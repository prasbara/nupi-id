"""
Authentication endpoints
- Register
- Login
- Get current user
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import datetime
import uuid

from ...database import get_db
from ...models.user import User
from ...models.umkm import UMKM
from ...schemas.auth import Token, UserLogin, UserRegister, UserResponse
from ...utils.security import verify_password, get_password_hash, create_access_token
from ...api.deps import get_current_user
from loguru import logger

router = APIRouter(prefix="/auth")


@router.post("/register", response_model=Token)
async def register(
    user_data: UserRegister,
    db: Session = Depends(get_db)
):
    """
    Register new UMKM with owner account
    Creates both UMKM tenant and owner user
    """
    
    # Check if email already exists
    existing_user = db.query(User).filter(User.email == user_data.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email sudah terdaftar"
        )
    
    # Generate tenant_id
    tenant_id = f"umkm-{uuid.uuid4().hex[:12]}"
    
    # Create UMKM tenant
    umkm = UMKM(
        tenant_id=tenant_id,
        business_name=user_data.business_name,
        business_type=user_data.business_type,
        owner_name=user_data.full_name,
        email=user_data.email,
        phone=user_data.phone
    )
    db.add(umkm)
    
    # Create user
    user = User(
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        full_name=user_data.full_name,
        tenant_id=tenant_id,
        role="owner",
        is_active=True
    )
    db.add(user)
    
    try:
        db.commit()
        logger.info(f"New UMKM registered: {user_data.business_name} ({tenant_id})")
    except Exception as e:
        db.rollback()
        logger.error(f"Registration failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Registrasi gagal. Silakan coba lagi."
        )
    
    # Create access token
    access_token = create_access_token(data={"sub": user.email})
    
    return {
        "access_token": access_token,
        "token_type": "bearer"
    }


@router.post("/login", response_model=Token)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    """
    Login with email and password
    Returns JWT access token
    """
    
    # Find user
    user = db.query(User).filter(User.email == form_data.username).first()
    
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email atau password salah",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Akun tidak aktif"
        )
    
    # Update last login
    user.last_login = datetime.utcnow()
    db.commit()
    
    # Create access token
    access_token = create_access_token(data={"sub": user.email})
    
    logger.info(f"User logged in: {user.email}")
    
    return {
        "access_token": access_token,
        "token_type": "bearer"
    }


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(
    current_user: User = Depends(get_current_user)
):
    """
    Get current authenticated user info
    """
    return current_user
