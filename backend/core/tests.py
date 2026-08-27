import re

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Document, DocumentShare, EmailOTP

User = get_user_model()


class DocumentFlowTests(APITestCase):
    def setUp(self):
        self.creator = User.objects.create_user(
            email='creator@test.com', password='pass12345'
        )
        self.editor = User.objects.create_user(
            email='editor@test.com', password='pass12345'
        )
        self.viewer = User.objects.create_user(
            email='viewer@test.com', password='pass12345'
        )

    def _auth(self, user):
        resp = self.client.post(
            reverse('core:login'),
            {'email': user.email, 'password': 'pass12345'},
            format='json',
        )
        return resp.data['access']

    def _create_doc(self, token, title='Test Doc'):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        return self.client.post(reverse('core:document-list'), {'title': title}, format='json')

    def test_create_and_list_document(self):
        token = self._auth(self.creator)
        resp = self._create_doc(token)
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['permission'], 'creator')

        list_resp = self.client.get(reverse('core:document-list'))
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_resp.data), 1)

    def test_update_content_preserves_structure(self):
        token = self._auth(self.creator)
        doc = self._create_doc(token).data
        content = {
            'type': 'doc',
            'content': [
                {'type': 'paragraph', 'content': [
                    {'type': 'text', 'marks': [{'type': 'bold'}], 'text': 'hi'}
                ]}
            ],
        }
        resp = self.client.patch(
            reverse('core:document-detail', args=[doc['id']]),
            {'content': content},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['content']['content'][0]['content'][0]['marks'][0]['type'], 'bold')

    def test_creator_can_delete(self):
        token = self._auth(self.creator)
        doc = self._create_doc(token).data
        resp = self.client.delete(reverse('core:document-detail', args=[doc['id']]))
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)

    def test_viewer_cannot_edit_but_can_view(self):
        owner_token = self._auth(self.creator)
        doc = self._create_doc(owner_token).data

        DocumentShare.objects.create(
            document=Document.objects.get(id=doc['id']),
            user=self.viewer,
            permission='view',
        )

        viewer_token = self._auth(self.viewer)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {viewer_token}')

        # Can read
        get_resp = self.client.get(reverse('core:document-detail', args=[doc['id']]))
        self.assertEqual(get_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(get_resp.data['permission'], 'view')

        # Cannot write
        patch_resp = self.client.patch(
            reverse('core:document-detail', args=[doc['id']]),
            {'title': 'Hacked'},
            format='json',
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_editor_can_edit_but_not_delete(self):
        owner_token = self._auth(self.creator)
        doc = self._create_doc(owner_token).data

        DocumentShare.objects.create(
            document=Document.objects.get(id=doc['id']),
            user=self.editor,
            permission='edit',
        )

        editor_token = self._auth(self.editor)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {editor_token}')

        patch_resp = self.client.patch(
            reverse('core:document-detail', args=[doc['id']]),
            {'title': 'Edited by editor'},
            format='json',
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)

        delete_resp = self.client.delete(reverse('core:document-detail', args=[doc['id']]))
        self.assertEqual(delete_resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_share_grant_and_revoke(self):
        owner_token = self._auth(self.creator)
        doc = self._create_doc(owner_token).data

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {owner_token}')
        share_resp = self.client.post(
            reverse('core:document-share', args=[doc['id']]),
            {'email': self.editor.email, 'permission': 'edit'},
            format='json',
        )
        self.assertEqual(share_resp.status_code, status.HTTP_201_CREATED)

        # Editor can now see it in their list
        editor_token = self._auth(self.editor)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {editor_token}')
        list_resp = self.client.get(reverse('core:document-list'))
        self.assertEqual(len(list_resp.data), 1)

        # Revoke
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {owner_token}')
        revoke_resp = self.client.post(
            reverse('core:document-revoke', args=[doc['id']]),
            {'user_id': self.editor.id},
            format='json',
        )
        self.assertEqual(revoke_resp.status_code, status.HTTP_200_OK)

        # Editor no longer sees it
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {editor_token}')
        list_resp = self.client.get(reverse('core:document-list'))
        self.assertEqual(len(list_resp.data), 0)

    def test_stranger_cannot_access(self):
        other = User.objects.create_user(
            email='stranger@test.com', password='pass12345'
        )
        owner_token = self._auth(self.creator)
        doc = self._create_doc(owner_token).data

        token = self._auth(other)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        resp = self.client.get(reverse('core:document-detail', args=[doc['id']]))
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)


class FileUploadTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='owner@test.com', password='pass12345'
        )
        login = self.client.post(
            reverse('core:login'),
            {'email': self.user.email, 'password': 'pass12345'},
            format='json',
        )
        self.token = login.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.token}')
        create = self.client.post(reverse('core:document-list'), {'title': 'D'}, format='json')
        self.doc_id = create.data['id']

    def test_upload_txt(self):
        resp = self.client.post(
            reverse('core:document-upload', args=[self.doc_id]),
            {'file': SimpleUploadedFile('notes.txt', b'Hello world\nSecond line', content_type='text/plain')},
            format='multipart',
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['title'], 'notes')
        content = resp.data['content']
        self.assertEqual(content['type'], 'doc')

    def test_upload_unsupported_type_rejected(self):
        resp = self.client.post(
            reverse('core:document-upload', args=[self.doc_id]),
            {'file': SimpleUploadedFile('notes.pdf', b'%PDF-1.4 fake', content_type='application/pdf')},
            format='multipart',
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class RegistrationTests(APITestCase):
    def test_register_verify_otp_flow(self):
        register = self.client.post(
            reverse('core:register'),
            {'email': 'new@test.com'},
            format='json',
        )
        self.assertEqual(register.status_code, status.HTTP_200_OK)
        self.assertNotIn('demo_otp', register.data)

        # The code is always sent by email and never returned in the API response.
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertEqual(email.to, ['new@test.com'])
        code = re.search(r'\b(\d{6})\b', email.body).group(1)
        self.assertIn(code, email.body)
        self.assertIn(code, ''.join(email.alternatives[0][0]))

        verify = self.client.post(
            reverse('core:verify-otp'),
            {
                'email': 'new@test.com',
                'code': code,
                'first_name': 'New',
                'last_name': 'User',
                'password': 'supersecret123',
                'confirm_password': 'supersecret123',
            },
            format='json',
        )
        self.assertEqual(verify.status_code, status.HTTP_200_OK)
        self.assertIn('access', verify.data)
        self.assertIn('refresh', verify.data)

        user = User.objects.get(email='new@test.com')
        self.assertTrue(user.is_active)
        # Password stored as a hashed value, never plaintext.
        self.assertNotEqual(user.password, 'supersecret123')
        self.assertTrue(user.check_password('supersecret123'))

        # The newly-created user can actually log in with the chosen password.
        login = self.client.post(
            reverse('core:login'),
            {'email': 'new@test.com', 'password': 'supersecret123'},
            format='json',
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        self.assertIn('access', login.data)

    def test_verify_otp_password_mismatch_fails(self):
        self.client.post(reverse('core:register'), {'email': 'match@test.com'}, format='json')
        otp = EmailOTP.objects.get(email='match@test.com', purpose='register')
        verify = self.client.post(
            reverse('core:verify-otp'),
            {
                'email': 'match@test.com',
                'code': otp.code,
                'password': 'supersecret123',
                'confirm_password': 'different123',
            },
            format='json',
        )
        self.assertEqual(verify.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email='match@test.com', is_active=True).exists())

    def test_verify_wrong_otp_fails(self):
        self.client.post(reverse('core:register'), {'email': 'bad@test.com'}, format='json')
        verify = self.client.post(
            reverse('core:verify-otp'),
            {
                'email': 'bad@test.com',
                'code': '000000',
                'password': 'supersecret123',
                'confirm_password': 'supersecret123',
            },
            format='json',
        )
        self.assertEqual(verify.status_code, status.HTTP_400_BAD_REQUEST)
