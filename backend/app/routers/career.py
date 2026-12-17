from datetime import datetime, timezone
import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import require_roles
from app.database.models import (
    AssessmentAnswer,
    AssessmentQuestion,
    CareerAssessment,
    CareerResult,
    RoleName,
    User,
)
from app.database.session import get_db
from app.schemas.management import CareerAssessmentCreate

router = APIRouter(prefix="/career", tags=["Career"])


@router.post("/assessments")
def create_assessment(
    payload: CareerAssessmentCreate,
    user: User = Depends(require_roles(RoleName.STUDENT)),
    db: Session = Depends(get_db),
):
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    assessment = CareerAssessment(
        student_id=user.student_profile.id,
        status="COMPLETED",
        completed_at=datetime.now(timezone.utc),
    )
    db.add(assessment)
    db.flush()

    for index, answer in enumerate(payload.answers, start=1):
        question_id = answer.get("question_id")
        if question_id:
            try:
                from uuid import UUID
                question_uuid = UUID(question_id)
            except ValueError:
                question_uuid = None
        else:
            question_uuid = None
        if question_uuid is None:
            question = AssessmentQuestion(
                prompt=f"Career assessment answer {index}",
                position=(assessment.id.int % 900000) * 10 + index,
            )
            db.add(question)
            db.flush()
            question_uuid = question.id
        db.add(
            AssessmentAnswer(
                assessment_id=assessment.id,
                question_id=question_uuid,
                selected_option=answer.get("career", ""),
                score_payload=json.dumps(answer),
            )
        )

    career_scores = {
        "AI / ML Engineer": 0,
        "Full Stack Developer": 0,
        "Data Scientist": 0,
        "Cybersecurity Engineer": 0,
        "Cloud / DevOps Engineer": 0,
        "Mobile App Developer": 0,
    }
    for answer in payload.answers:
        career = answer.get("career")
        points = answer.get("points", "0")
        if career in career_scores:
            career_scores[career] += int(points)

    total = sum(career_scores.values())
    for career, points in career_scores.items():
        db.add(
            CareerResult(
                assessment_id=assessment.id,
                career_name=career,
                match_percentage=round(points / total * 100, 2) if total else 0,
            )
        )
    db.commit()
    db.refresh(assessment)
    return {"id": str(assessment.id), "status": assessment.status, "career_result_count": len(career_scores)}


@router.get("/assessments/me")
def my_assessments(
    user: User = Depends(require_roles(RoleName.STUDENT)),
    db: Session = Depends(get_db),
):
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    assessments = db.scalars(
        select(CareerAssessment).where(
            CareerAssessment.student_id == user.student_profile.id
        ).order_by(CareerAssessment.created_at.desc())
    ).all()
    return [
        {"id": str(item.id), "status": item.status, "completed_at": item.completed_at}
        for item in assessments
    ]


@router.get("/results/me")
def my_results(
    user: User = Depends(require_roles(RoleName.STUDENT)),
    db: Session = Depends(get_db),
):
    if user.student_profile is None:
        raise HTTPException(404, "Student profile not found")
    assessments = db.scalars(
        select(CareerAssessment).where(CareerAssessment.student_id == user.student_profile.id)
    ).all()
    assessment_ids = [item.id for item in assessments]
    results = db.scalars(
        select(CareerResult).where(CareerResult.assessment_id.in_(assessment_ids))
        .order_by(CareerResult.match_percentage.desc())
    ).all()
    return [
        {
            "career_name": item.career_name,
            "match_percentage": float(item.match_percentage),
            "assessment_id": str(item.assessment_id),
        }
        for item in results
    ]
