"""
AI schemas
"""

from pydantic import BaseModel
from typing import List, Dict, Any, Optional


class ChatRequest(BaseModel):
    """Chat request"""
    message: str
    conversation_history: Optional[List[Dict[str, str]]] = []


class ChatResponse(BaseModel):
    """Chat response"""
    success: bool = True
    response: str
    powered_by: str = "Groq AI"


class FinanceAnalysisResponse(BaseModel):
    """Finance analysis response"""
    success: bool = True
    data: Dict[str, Any]
    powered_by: str = "Groq AI"


class SocialCaptionRequest(BaseModel):
    """Social media caption request"""
    product_name: str
    product_category: str
    target_audience: str = "umum"
    tone: str = "friendly"


class TrendForecastRequest(BaseModel):
    """Trend forecast request"""
    days: int = 30
