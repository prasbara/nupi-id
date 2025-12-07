"""
Authentication schemas
"""

from pydantic import BaseModel, EmailStr
from typing import Optional


class Token(BaseModel):
    """JWT token response"""
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    """Token payload data"""
    email: Optional[str] = None


class UserLogin(BaseModel):
    """Login request"""
    email: EmailStr
    password: str


class UserRegister(BaseModel):
    """Registration request"""
    email: EmailStr
    password: str
    full_name: str
    business_name: str
    business_type: str
    phone: Optional[str] = None


class UserResponse(BaseModel):
    """User response"""
    id: int
    email: str
    full_name: Optional[str]
    tenant_id: str
    role: str
    
    class Config:
        from_attributes = True
