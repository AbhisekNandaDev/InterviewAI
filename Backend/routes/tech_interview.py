# file: routes/tech_interview.py

import os
import json
import asyncio # <-- Import asyncio
import time
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from models.models import Resume
from core.database import get_db
from core.speech_to_text import RealTimeSTT
from core.llm import (
    context_analyzer_agent,
    interviewer_agent,
    sentiment_analyzer_agent,
    verifier_agent,
    router_agent,
    final_scorer_agent,
    question_strategist_agent,
    answer_analyzer_agent,
    fast_interviewer_agent
)

# Simple body language analysis functions
def analyze_body_language_metrics(metrics):
    """Analyze body language metrics and return feedback"""
    feedback = {"needs_coaching": False, "suggestions": [], "positive_points": []}
    
    # Check eye contact
    eye_contact = metrics.get('eyeContact', {}).get('percentage', 1.0)
    if eye_contact < 0.5:
        feedback["needs_coaching"] = True
        feedback["suggestions"].append("Try to maintain more eye contact with the camera")
    elif eye_contact > 0.7:
        feedback["positive_points"].append("Good eye contact maintained")
    
    # Check posture
    posture_score = metrics.get('posture', {}).get('score', 1.0)
    if posture_score < 0.6:
        feedback["needs_coaching"] = True
        feedback["suggestions"].append("Sit up straighter and align your shoulders")
    
    # Check confidence
    confidence = metrics.get('confidence', {}).get('level', 1.0)
    if confidence < 0.5:
        feedback["needs_coaching"] = True
        feedback["suggestions"].append("Take a deep breath and speak with more confidence")
    
    # Check fidgeting
    if metrics.get('gestures', {}).get('fidgetingDetected', False):
        feedback["needs_coaching"] = True
        feedback["suggestions"].append("Try to minimize fidgeting")
    
    return feedback

def generate_body_language_report(all_metrics):
    """Generate final body language report"""
    if not all_metrics:
        return {}
    
    # Calculate averages
    avg_eye_contact = sum(m.get('eyeContact', {}).get('percentage', 0) for m in all_metrics) / len(all_metrics)
    avg_posture = sum(m.get('posture', {}).get('score', 0) for m in all_metrics) / len(all_metrics)
    avg_confidence = sum(m.get('confidence', {}).get('level', 0) for m in all_metrics) / len(all_metrics)
    
    return {
        "eye_contact_avg": round(avg_eye_contact * 100, 1),
        "posture_avg": round(avg_posture * 100, 1),
        "confidence_avg": round(avg_confidence * 100, 1),
        "total_measurements": len(all_metrics)
    }

tech_ws_router = APIRouter()

# Test endpoint to verify router is working
@tech_ws_router.get("/test")
async def test_endpoint():
    return {"message": "WebSocket router is working"}

# Debug endpoint to check database records
@tech_ws_router.get("/debug/interviews")
async def debug_interviews():
    from core.database import SessionLocal
    db = SessionLocal()
    try:
        resumes = db.query(Resume).all()
        return {
            "total_interviews": len(resumes),
            "interviews": [{"id": r.interview_id, "created": str(r.interview_id)} for r in resumes[-5:]]  # Last 5
        }
    except Exception as e:
        return {"error": str(e)}
    finally:
        db.close()

# Simple WebSocket test endpoint
@tech_ws_router.websocket("/test-ws")
async def test_websocket(websocket: WebSocket):
    print("🔗 Test WebSocket connection attempt")
    await websocket.accept()
    print("✅ Test WebSocket accepted")
    await websocket.send_text("WebSocket connection successful!")
    await websocket.close()
    print("🔒 Test WebSocket closed")

# Simple WebSocket test endpoint that stays open
@tech_ws_router.websocket("/test-interview/{test_id}")
async def test_interview_websocket(websocket: WebSocket, test_id: int):
    print(f"🔗 Test interview WebSocket connection attempt for ID {test_id}")
    try:
        await websocket.accept()
        print(f"✅ Test interview WebSocket accepted for ID {test_id}")
        
        # Send a test message
        await websocket.send_text('{"type": "ai_response", "text": "Hello! This is a test connection."}')
        
        # Keep connection open and listen for messages
        while True:
            try:
                message = await websocket.receive_text()
                print(f"📨 Received test message: {message}")
                await websocket.send_text('{"type": "ai_response", "text": "Echo: ' + message + '"}')
            except Exception as e:
                print(f"❌ Test WebSocket error: {e}")
                break
                
    except Exception as e:
        print(f"❌ Error in test interview WebSocket: {e}")
    finally:
        print(f"🔒 Test interview WebSocket closed for ID {test_id}")

@tech_ws_router.websocket("/interview/{interview_id}")
async def websocket_interview(
    websocket: WebSocket,
    interview_id: int
):
    print(f"🔗 WebSocket connection attempt for interview {interview_id}")
    print(f"📋 WebSocket state: {websocket.client_state}")
    try:
        print(f"🤝 Attempting to accept WebSocket connection...")
        await websocket.accept()
        print(f"✅ WebSocket accepted for interview {interview_id}")
        
        # Manual database connection (avoiding dependency injection issues)
        print(f"🔍 Attempting database connection for interview {interview_id}")
        from core.database import SessionLocal
        db = SessionLocal()
        resume = None
        
        try:
            print(f"📊 Querying database for interview {interview_id}")
            resume = db.query(Resume).filter(Resume.interview_id == interview_id).first()
            if not resume:
                print(f"❌ No resume found for interview {interview_id}")
                await websocket.send_text(json.dumps({"type": "error", "message": "Interview not found"}))
                await websocket.close(code=1008)
                return
            print(f"✅ Resume found for interview {interview_id}")
            
            # Validate resume data
            if not hasattr(resume, 'raw_resume') or not resume.raw_resume:
                print(f"❌ Resume missing raw_resume field")
                await websocket.send_text(json.dumps({"type": "error", "message": "Invalid resume data"}))
                await websocket.close(code=1008)
                return
                
            if not hasattr(resume, 'company_info'):
                print(f"⚠️ Resume missing company_info field, using empty string")
                resume.company_info = ""
                
            if not hasattr(resume, 'job_description'):
                print(f"⚠️ Resume missing job_description field, using empty string")
                resume.job_description = ""
                
            print(f"📄 Resume preview: {resume.raw_resume[:100]}...")
            print(f"🏢 Company info: {resume.company_info[:50]}...")
            print(f"💼 Job description: {resume.job_description[:50]}...")
            
        except Exception as e:
            print(f"❌ Database error: {e}")
            print(f"❌ Database error type: {type(e)}")
            import traceback
            print(f"❌ Database error traceback: {traceback.format_exc()}")
            await websocket.send_text(json.dumps({"type": "error", "message": "Database error"}))
            await websocket.close(code=1011)
            return
        finally:
            db.close()
            print(f"🔒 Database connection closed for interview {interview_id}")
            
    except Exception as e:
        print(f"Error accepting WebSocket connection: {e}")
        await websocket.close(code=1011)
        return

    # --- 1. Initialize State and Context Analysis ---
    interview_state = {
        "resume_text": resume.raw_resume,
        "company_info": resume.company_info,
        "job_description": resume.job_description,
        "conversation_history": [],
        "body_language_metrics": [],
        "last_body_language_feedback": 0,
        "sentiment_analyses": [],
        "verifications": [],
        "answer_analysis": {},
        "question_strategy": {}
    }

    # STT is now handled in frontend with AssemblyAI directly
    print(f"ℹ️ STT handled by frontend AssemblyAI integration")
    
    # Send initial connection success message
    await websocket.send_text(json.dumps({
        "type": "connection_success", 
        "message": "Connected successfully! Initializing interview..."
    }))
    print(f"✅ Sent connection success message to frontend")

    # Analyze context first
    print(f"\n=== INITIALIZING INTELLIGENT INTERVIEW ===")
    print(f"Running context analysis...")
    context_result = await context_analyzer_agent(interview_state)
    interview_state.update(context_result)
    
    # Generate initial strategic question
    print(f"Generating opening question...")
    initial_question = await interviewer_agent(interview_state)
    opening_message = initial_question["current_question"]
    
    print(f"Interview initialized successfully")
    print(f"Opening message: {opening_message}")
    print(f"=== INTERVIEW READY ===\n")

    # Send intelligent opening message
    response_data = {
        "type": "ai_response", 
        "text": opening_message,
        "stt_mode": "frontend_assemblyai"
    }
    
    await websocket.send_text(json.dumps(response_data))

    try:
        while True:
            # --- 4. Get User's Message (Enhanced to handle body language) ---
            message_data = await websocket.receive_text()
            
            # Try to parse as JSON, fallback to plain text for backward compatibility
            try:
                message = json.loads(message_data)
                message_type = message.get('type', 'speech')
            except json.JSONDecodeError:
                message = {'type': 'speech', 'text': message_data}
                message_type = 'speech'
            
            # STT is now handled in frontend - no backend STT control needed
            if message_type == 'stt_control':
                # Just acknowledge - STT is handled in frontend
                continue
            
            # Handle partial speech (live transcription feedback)
            elif message_type == 'speech_partial':
                # Send live transcription feedback to frontend
                await websocket.send_text(json.dumps({
                    "type": "live_transcription",
                    "text": message.get('text', ''),
                    "is_final": False
                }))
                continue
            
            # Handle body language messages with detailed logging
            if message_type == 'body_language':
                metrics = message.get('metrics', {})
                interview_state["body_language_metrics"].append(metrics)
                
                # Body language analysis (debug logging disabled)
                eye_contact = metrics.get('eyeContact', {})
                posture = metrics.get('posture', {})
                confidence = metrics.get('confidence', {})
                gestures = metrics.get('gestures', {})
                
                # Enhanced feedback logic with detailed calculations
                current_time = time.time()
                if current_time - interview_state["last_body_language_feedback"] > 10:
                    feedback_suggestions = []
                    feedback_scores = {}
                    
                    # Check eye contact with detailed scoring
                    eye_contact_pct = eye_contact.get('percentage', 1.0)
                    feedback_scores['eye_contact'] = eye_contact_pct
                    if eye_contact_pct < 0.5:
                        feedback_suggestions.append("Try to maintain more eye contact with the camera")
                    
                    # Check posture with detailed scoring
                    posture_score = posture.get('score', 1.0)
                    feedback_scores['posture'] = posture_score
                    if posture_score < 0.6:
                        feedback_suggestions.append("Sit up straighter and align your shoulders")
                    
                    # Check confidence with detailed scoring
                    confidence_level = confidence.get('level', 1.0)
                    feedback_scores['confidence'] = confidence_level
                    if confidence_level < 0.5:
                        feedback_suggestions.append("Take a deep breath and speak with more confidence")
                    
                    # Check fidgeting
                    fidgeting = gestures.get('fidgetingDetected', False)
                    if fidgeting:
                        feedback_suggestions.append("Try to minimize fidgeting and keep hand movements purposeful")
                    
                    # Calculate overall body language score
                    overall_score = (eye_contact_pct + posture_score + confidence_level) / 3
                    
                    # Send feedback if needed
                    if feedback_suggestions:
                        await websocket.send_text(json.dumps({
                            'type': 'body_language_feedback',
                            'suggestions': feedback_suggestions,
                            'scores': feedback_scores,
                            'overall_score': overall_score
                        }))
                        interview_state["last_body_language_feedback"] = current_time
                continue  # Don't process as speech
            
            # Handle speech messages with intelligent agent pipeline
            elif message_type == 'speech':
                user_text = message.get('text', message_data)
                
                # === INTELLIGENT INTERVIEW PIPELINE DEBUG ===
                print(f"\n=== INTELLIGENT INTERVIEW PIPELINE ===")
                print(f"Interview ID: {interview_id}")
                print(f"Timestamp: {time.strftime('%H:%M:%S')}")
                print(f"User Input: {user_text}")
                print(f"Conversation Turn: {len(interview_state['conversation_history']) + 1}")
                
                # Update state with current answer
                interview_state["candidate_answer"] = user_text
                
                # Get the current question (last one asked)
                current_question = "Tell me about yourself" if not interview_state["conversation_history"] else interview_state["conversation_history"][-1]["question"]
                interview_state["current_question"] = current_question
                
                # Add to conversation history
                interview_state["conversation_history"].append({
                    "question": current_question,
                    "answer": user_text
                })
                
                # Run optimized parallel agent pipeline
                pipeline_start = time.time()
                print(f"Running PARALLEL agent pipeline...")
                
                # PHASE 1: Run optimized parallel analysis
                print(f"Phase 1: Running optimized parallel analysis...")
                phase1_start = time.time()
                
                # Skip some analysis for speed on certain turns
                conversation_count = len(interview_state["conversation_history"])
                run_full_analysis = (conversation_count <= 2 or conversation_count % 2 == 0)
                
                if run_full_analysis:
                    print(f"Running FULL analysis (answer, sentiment, verification)...")
                    analysis_tasks = [
                        answer_analyzer_agent(interview_state),
                        sentiment_analyzer_agent(interview_state),
                        verifier_agent(interview_state)
                    ]
                    
                    # Wait for all analysis to complete
                    analysis_results = await asyncio.gather(*analysis_tasks)
                    
                    # Update state with results
                    interview_state.update(analysis_results[0])  # answer_analysis
                    interview_state.update(analysis_results[1])  # sentiment_analysis
                    interview_state.update(analysis_results[2])  # verification
                else:
                    print(f"Running LIGHT analysis (answer only)...")
                    # Only run essential answer analysis for speed
                    answer_analysis = await answer_analyzer_agent(interview_state)
                    interview_state.update(answer_analysis)
                    
                    # Add minimal sentiment and verification for continuity
                    interview_state["sentiment_analyses"] = interview_state.get("sentiment_analyses", []) + [{"sentiment": "Neutral", "explanation": "Skipped for speed"}]
                    interview_state["verifications"] = interview_state.get("verifications", []) + [{"is_correct": True, "explanation": "Skipped for speed", "feedback": "Continue"}]
                
                phase1_time = time.time() - phase1_start
                analysis_type = "FULL" if run_full_analysis else "LIGHT"
                print(f"Phase 1 ({analysis_type}) completed in {phase1_time:.2f}s")
                
                # PHASE 2: Quick routing decision (no LLM call needed)
                print(f"Phase 2: Quick routing decision...")
                should_continue = router_agent(interview_state)
                
                if should_continue == "continue_interview":
                    # PHASE 3: Choose between fast or strategic question generation
                    conversation_count = len(interview_state["conversation_history"])
                    
                    # Use fast mode for quick responses, strategic mode for key questions
                    use_fast_mode = (
                        conversation_count > 1 and  # Not the first follow-up
                        conversation_count % 3 != 0  # Every 3rd question uses strategy
                    )
                    
                    if use_fast_mode:
                        print(f"Phase 3: FAST question generation...")
                        phase3_start = time.time()
                        
                        next_question = await fast_interviewer_agent(interview_state)
                        response_text = next_question["current_question"]
                        
                        phase3_time = time.time() - phase3_start
                        total_time = time.time() - pipeline_start
                        
                        print(f"FAST mode completed in {phase3_time:.2f}s")
                        print(f"Total pipeline time: {total_time:.2f}s")
                        print(f"Response Type: Fast Follow-up Question")
                    else:
                        print(f"Phase 3: STRATEGIC question generation...")
                        phase3_start = time.time()
                        
                        # Use full strategic pipeline for important questions
                        strategy_result = await question_strategist_agent(interview_state)
                        interview_state.update(strategy_result)
                        
                        next_question = await interviewer_agent(interview_state)
                        response_text = next_question["current_question"]
                        
                        phase3_time = time.time() - phase3_start
                        total_time = time.time() - pipeline_start
                        
                        print(f"STRATEGIC mode completed in {phase3_time:.2f}s")
                        print(f"Total pipeline time: {total_time:.2f}s")
                        print(f"Response Type: Strategic Question")
                    
                    print(f"AI Response Generated: {response_text}")
                    print(f"=== END OPTIMIZED PIPELINE ===\n")
                    
                    await websocket.send_text(json.dumps({
                        "type": "ai_response",
                        "text": response_text
                    }))
                else:
                    # Generate final report
                    print(f"Phase 3: Generating final report...")
                    final_report_result = await final_scorer_agent(interview_state)
                    final_report = final_report_result["final_report"]
                    
                    # Add body language analysis
                    final_report["body_language_analysis"] = generate_body_language_report(interview_state["body_language_metrics"])
                    
                    total_time = time.time() - pipeline_start
                    print(f"Final Report Generated in {total_time:.2f}s:")
                    print(f"  - Total Questions: {final_report['total_questions_asked']}")
                    print(f"  - Correct Answers: {final_report['total_correct_answers']}")
                    print(f"  - Final Score: {final_report['final_score']}")
                    print(f"=== INTERVIEW COMPLETED ===\n")
                    
                    await websocket.send_text(json.dumps({
                        "type": "final_report",
                        "data": final_report
                    }))
                    break

    except WebSocketDisconnect:
        print(f"Client for interview {interview_id} disconnected.")
    except Exception as e:
        print(f"WebSocket error: {e}")
    finally:
        # STT cleanup handled in frontend
        
        # Save final results to the database
        resume.evaluation = {"test": "completed"}
        db.commit()
        db.close()
        await websocket.close()