from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from core.models import Document, DocumentShare

User = get_user_model()

SAMPLE_DOC = {
    'type': 'doc',
    'content': [
        {'type': 'heading', 'attrs': {'level': 1}, 'content': [
            {'type': 'text', 'text': 'Welcome to Paperly'}
        ]},
        {'type': 'paragraph', 'content': [
            {'type': 'text', 'text': 'This is a collaborative document editor. Create, format, and share documents with your team.'}
        ]},
        {'type': 'heading', 'attrs': {'level': 2}, 'content': [
            {'type': 'text', 'text': 'What you can do'}
        ]},
        {'type': 'bulletList', 'content': [
            {'type': 'listItem', 'content': [
                {'type': 'paragraph', 'content': [
                    {'type': 'text', 'text': 'Create and edit rich-text documents with '},
                    {'type': 'text', 'marks': [{'type': 'bold'}], 'text': 'bold'},
                    {'type': 'text', 'text': ', '},
                    {'type': 'text', 'marks': [{'type': 'italic'}], 'text': 'italic'},
                    {'type': 'text', 'text': ', and '},
                    {'type': 'text', 'marks': [{'type': 'underline'}], 'text': 'underline'},
                    {'type': 'text', 'text': ' formatting.'}
                ]}
            ]},
            {'type': 'listItem', 'content': [
                {'type': 'paragraph', 'content': [
                    {'type': 'text', 'text': 'Import .txt, .md, or .docx files.'}
                ]}
            ]},
            {'type': 'listItem', 'content': [
                {'type': 'paragraph', 'content': [
                    {'type': 'text', 'text': 'Share documents with teammates and control their access.'}
                ]}
            ]},
        ]},
        {'type': 'heading', 'attrs': {'level': 2}, 'content': [
            {'type': 'text', 'text': 'Try editing this document'}
        ]},
        {'type': 'paragraph', 'content': [
            {'type': 'text', 'text': 'Click anywhere in the document and start typing. Your changes save automatically.'}
        ]},
    ],
}

SHARED_DOC = {
    'type': 'doc',
    'content': [
        {'type': 'heading', 'attrs': {'level': 1}, 'content': [
            {'type': 'text', 'text': 'Budget Review'}
        ]},
        {'type': 'paragraph', 'content': [
            {'type': 'text', 'text': 'Q3 financial review notes shared with the team.'}
        ]},
        {'type': 'heading', 'attrs': {'level': 3}, 'content': [
            {'type': 'text', 'text': 'Key numbers'}
        ]},
        {'type': 'orderedList', 'content': [
            {'type': 'listItem', 'content': [
                {'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Revenue +12% quarter over quarter'}]}
            ]},
            {'type': 'listItem', 'content': [
                {'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Costs flat; margin improved to 34%'}]}
            ]},
            {'type': 'listItem', 'content': [
                {'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Two new hires approved'}]}
            ]},
        ]},
    ],
}


class Command(BaseCommand):
    help = 'Seed demo users and documents.'

    def handle(self, *args, **options):
        owner, _ = User.objects.get_or_create(
            email='owner@test.com',
            defaults={
                'first_name': 'Denise',
                'last_name': 'Owens',
                'is_active': True,
            },
        )
        owner.set_password('password123')
        owner.save()

        editor, _ = User.objects.get_or_create(
            email='editor@test.com',
            defaults={
                'first_name': 'Elena',
                'last_name': 'Edwards',
                'is_active': True,
            },
        )
        editor.set_password('password123')
        editor.save()

        viewer, _ = User.objects.get_or_create(
            email='viewer@test.com',
            defaults={
                'first_name': 'Victor',
                'last_name': 'Vance',
                'is_active': True,
            },
        )
        viewer.set_password('password123')
        viewer.save()

        # Demo documents
        welcome_doc, _ = Document.objects.get_or_create(
            title='Welcome to Paperly',
            creator=owner,
        )
        welcome_doc.content = SAMPLE_DOC
        welcome_doc.save()

        budget_doc, _ = Document.objects.get_or_create(
            title='Budget Review',
            creator=owner,
        )
        budget_doc.content = SHARED_DOC
        budget_doc.save()

        # Sharing: editor can edit, viewer can view
        DocumentShare.objects.get_or_create(
            document=budget_doc,
            user=editor,
            defaults={'permission': 'edit'},
        )
        DocumentShare.objects.get_or_create(
            document=budget_doc,
            user=viewer,
            defaults={'permission': 'view'},
        )

        self.stdout.write(self.style.SUCCESS(
            'Seeded users: owner@test.com / password123, '
            'editor@test.com / password123, viewer@test.com / password123'
        ))
