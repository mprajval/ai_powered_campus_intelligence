from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.dependencies import get_current_user, require_roles
from app.database.models import Document, DocumentPermission, RoleName, User
from app.database.session import get_db

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.get("")
def list_documents(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if RoleName.ADMIN in {role.name for role in user.roles}:
        return db.scalars(select(Document).order_by(Document.created_at.desc())).all()
    role_names = {role.name for role in user.roles}
    permitted = db.scalars(
        select(Document).join(Document.permissions).where(
            DocumentPermission.role_name.in_(role_names),
            DocumentPermission.can_read.is_(True),
        )
    ).unique().all()
    return [document for document in permitted]


@router.post("/upload")
async def upload_document(
    title: str = Form(...),
    visibility: str = Form("PRIVATE"),
    file: UploadFile = File(...),
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    upload_dir = Path(settings.upload_directory)
    upload_dir.mkdir(parents=True, exist_ok=True)
    content = await file.read(settings.max_upload_size_mb * 1024 * 1024 + 1)
    if len(content) > settings.max_upload_size_mb * 1024 * 1024:
        raise HTTPException(413, "Uploaded file exceeds configured size limit")

    stored_name = f"{uuid4().hex}_{file.filename or 'document'}"
    stored_path = upload_dir / stored_name
    stored_path.write_bytes(content)

    document = Document(
        title=title,
        owner_id=user.id,
        storage_path=str(stored_path),
        file_name=file.filename or "document",
        content_type=file.content_type or "application/octet-stream",
        file_size=len(content),
        visibility=visibility,
    )
    db.add(document)
    db.commit()
    db.refresh(document)
    return {
        "id": str(document.id),
        "title": document.title,
        "file_name": document.file_name,
        "content_type": document.content_type,
        "file_size": document.file_size,
        "visibility": document.visibility,
    }


@router.get("/{document_id}")
def download_document(
    document_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = db.get(Document, UUID(document_id))
    if document is None:
        raise HTTPException(404, "Document not found")
    role_names = {role.name for role in user.roles}
    permitted = RoleName.ADMIN in role_names or document.owner_id == user.id
    if not permitted:
        permission = db.scalar(
            select(DocumentPermission).where(
                DocumentPermission.document_id == document.id,
                DocumentPermission.role_name.in_(role_names),
                DocumentPermission.can_read.is_(True),
            )
        )
        permitted = permission is not None
    if not permitted:
        raise HTTPException(403, "You cannot access this document")
    path = Path(document.storage_path)
    if not path.exists():
        raise HTTPException(404, "Stored document file not found")
    return FileResponse(path, filename=document.file_name, media_type=document.content_type)


@router.delete("/{document_id}", status_code=204)
def delete_document(
    document_id: str,
    user: User = Depends(require_roles(RoleName.FACULTY, RoleName.ADMIN)),
    db: Session = Depends(get_db),
):
    document = db.get(Document, UUID(document_id))
    if document is None:
        raise HTTPException(404, "Document not found")
    role_names = {role.name for role in user.roles}
    if RoleName.ADMIN not in role_names and document.owner_id != user.id:
        raise HTTPException(403, "You cannot delete this document")
    Path(document.storage_path).unlink(missing_ok=True)
    db.delete(document)
    db.commit()
    return None
