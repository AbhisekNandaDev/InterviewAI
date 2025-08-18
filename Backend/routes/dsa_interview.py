# file: routes/dsa_interview.py

import os
import json
import asyncio
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, Form, HTTPException #<-- Import HTTPException
from sqlalchemy.orm import Session
from models.models import DSAInterview
from core.database import get_db
from core.llm import dsa_question_agent, dsa_interviewer_agent

dsa_router = APIRouter()

@dsa_router.post("/generate_question")
async def generate_dsa_question(
    company_name: str = Form(...),
    experience_level: str = Form(...),
    db: Session = Depends(get_db)
):
    """
    Generates a DSA question and creates a new DSA interview session.
    """
    initial_state = {
        "company_name": company_name,
        "experience_level": experience_level
    }
    
    # --- FIX: Add a try...except block to gracefully handle errors ---
    try:
        question_update = await dsa_question_agent(initial_state)

        db_dsa_interview = DSAInterview(
            company_name=company_name,
            experience_level=experience_level,
            generated_question=question_update["dsa_question"]
        )
        db.add(db_dsa_interview)
        db.commit()
        db.refresh(db_dsa_interview)
        
        return {
            "dsa_interview_id": db_dsa_interview.dsa_interview_id,
            "question": db_dsa_interview.generated_question
        }
    except Exception as e:
        # If anything goes wrong, rollback the DB and send a proper JSON error
        db.rollback()
        print(f"Error generating DSA question: {e}")
        raise HTTPException(
            status_code=500, 
            detail=f"An error occurred while generating the question: {str(e)}"
        )

# --- (The websocket endpoint remains the same) ---
@dsa_router.websocket("/ws/interview/{dsa_interview_id}")
async def websocket_dsa_interview(
    websocket: WebSocket,
    dsa_interview_id: int,
    db: Session = Depends(get_db)
):
    await websocket.accept()
    
    dsa_interview = db.query(DSAInterview).filter(DSAInterview.dsa_interview_id == dsa_interview_id).first()
    if not dsa_interview:
        await websocket.close(code=1008)
        return

    code_submission = await websocket.receive_text()
    dsa_interview.code_submission = code_submission
    db.commit()

    interview_state = {
        "dsa_question": dsa_interview.generated_question,
        "code_submission": dsa_interview.code_submission,
        "conversation_history": []
    }

    question_update = await dsa_interviewer_agent(interview_state)
    interview_state.update(question_update)
    await websocket.send_text(json.dumps({"type": "ai_response", "text": interview_state["current_question"]}))

    try:
        while True:
            user_text = await websocket.receive_text()
            interview_state["conversation_history"].append({
                "question": interview_state["current_question"], "answer": user_text
            })

            if len(interview_state["conversation_history"]) >= 5:
                await websocket.send_text(json.dumps({"type": "final_report", "data": {"overall_summary": "Interview complete. Thank you!"}}))
                break
            
            question_update = await dsa_interviewer_agent(interview_state)
            interview_state.update(question_update)
            await websocket.send_text(json.dumps({"type": "ai_response", "text": interview_state["current_question"]}))

    except WebSocketDisconnect:
        print(f"Client for DSA interview {dsa_interview_id} disconnected.")
    finally:
        db.commit()
        await websocket.close()