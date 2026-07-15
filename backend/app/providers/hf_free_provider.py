import os
import tempfile
from pathlib import Path
from urllib.request import pathname2url

from huggingface_hub import InferenceClient
from genblaze_core.providers.base import SyncProvider, ProviderCapabilities
from genblaze_core.models.enums import Modality
from genblaze_core.models.step import Step
from genblaze_core.models.asset import Asset
from genblaze_core.exceptions import ProviderError
from genblaze_core.runnable.config import RunnableConfig

class HFFreeProvider(SyncProvider):
    """Custom provider wrapping Hugging Face InferenceClient for FLUX.1-schnell."""
    
    name = "hf-free"

    def __init__(self, api_key: str | None = None, **kwargs):
        super().__init__(**kwargs)
        self.api_key = api_key or os.getenv("HUGGINGFACE_API_KEY") or os.getenv("HF_TOKEN")
        if not self.api_key:
            raise ValueError("HUGGINGFACE_API_KEY or HF_TOKEN is required for HFFreeProvider")
        self.client = InferenceClient(api_key=self.api_key)

    def get_capabilities(self) -> ProviderCapabilities:
        return ProviderCapabilities(
            supported_modalities=[Modality.IMAGE],
            supported_inputs=["text"],
            output_formats=["image/png"],
        )

    def generate(self, step: Step, config: RunnableConfig | None = None) -> Step:
        try:
            model_id = step.model or 'black-forest-labs/FLUX.1-schnell'
            
            # Hugging Face InferenceClient text_to_image returns a PIL Image
            image = self.client.text_to_image(
                prompt=step.prompt,
                model=model_id,
            )
            
            if not image:
                raise ProviderError("Hugging Face generated no image.")

            mime_type = "image/png"
            
            fd, temp_path = tempfile.mkstemp(suffix=".png", prefix="hffree_")
            with os.fdopen(fd, 'wb') as f:
                image.save(f, format="PNG")
                
            file_url = Path(temp_path).as_uri()
            
            step.assets.append(Asset(url=file_url, media_type=mime_type))
            step.provider_payload = {"hf_free": {"status": "succeeded"}}
            
            return step
            
        except Exception as exc:
            raise ProviderError(f"HFFreeProvider generate failed: {exc}") from exc
