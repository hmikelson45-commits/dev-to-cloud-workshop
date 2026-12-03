import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.services import gemini_service as service


class GeminiServiceTests(unittest.TestCase):
    def setUp(self):
        service._client = None

    def tearDown(self):
        service._client = None

    @patch.object(service.genai, "Client")
    @patch.object(service.settings, "GEMINI_API_KEY", None)
    def test_missing_api_key(self, mock_client):
        with self.assertRaises(service.GeminiConfigurationError):
            service._get_client()
        mock_client.assert_not_called()

    @patch.object(service, "_get_client")
    def test_text_generation(self, get_client):
        client = Mock()
        client.models.generate_content.return_value = SimpleNamespace(text="Hello")
        get_client.return_value = client

        result = service.generate_text("Say hello")

        self.assertEqual(result, "Hello")
        client.models.generate_content.assert_called_once()

    @patch.object(service, "_get_client")
    def test_query_embedding_prefix(self, get_client):
        client = Mock()
        client.models.embed_content.return_value = SimpleNamespace(
            embeddings=[SimpleNamespace(values=[0.1, 0.2, 0.3])]
        )
        get_client.return_value = client

        result = service.embed_query("Find campus events")

        self.assertEqual(result, [0.1, 0.2, 0.3])
        kwargs = client.models.embed_content.call_args.kwargs
        self.assertEqual(
            kwargs["contents"],
            "task: search result | query: Find campus events",
        )

    @patch.object(service, "_get_client")
    def test_document_embedding_prefix(self, get_client):
        client = Mock()
        client.models.embed_content.return_value = SimpleNamespace(
            embeddings=[SimpleNamespace(values=[0.4, 0.5])]
        )
        get_client.return_value = client

        result = service.embed_document("Library closes at 6 PM", "Library Notice")

        self.assertEqual(result, [0.4, 0.5])
        kwargs = client.models.embed_content.call_args.kwargs
        self.assertEqual(
            kwargs["contents"],
            "title: Library Notice | text: Library closes at 6 PM",
        )

    def test_empty_query_rejected(self):
        with self.assertRaises(service.GeminiInvalidInputError):
            service.embed_query("   ")

    def test_empty_document_rejected(self):
        with self.assertRaises(service.GeminiInvalidInputError):
            service.embed_document("")

if __name__ == "__main__":
    unittest.main()
