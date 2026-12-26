from typing import Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str


class ImageRequest(BaseModel):
    prompt: str
    image: Optional[str] = None


class ChatConversationRequest(BaseModel):
    user_id: str
    # title: str
    mode: str
    memory_enable: bool


class UpdateTitleRequest(BaseModel):
    title: str = Field(min_length=1, max_length=255, pattern=r"\S")


class UpdateProfileRequest(BaseModel):
    profile_json: dict


class DeleteProfileFieldsRequest(BaseModel):
    fields: list[str]


class ProfileSummaryResponse(BaseModel):
    user_id: int
    profile_summary: Optional[str] = None


class UpdateMemoryRequest(BaseModel):
    memory_enable: bool
