# file: core/llm.py

import os
import logging
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import ChatPromptTemplate
from pydantic import BaseModel, Field
from langchain_core.output_parsers import PydanticOutputParser
from dotenv import load_dotenv
from typing import List
import re


# --- Setup ---
logging.basicConfig(level=logging.INFO, format='%(message)s')
load_dotenv()
GEMINI_MODEL = "gemini-2.5-flash"

# --- Enhanced Pydantic Models ---
class ContextSummary(BaseModel):
    candidate_name: str = Field(description="The candidate's full name")
    role_title: str = Field(description="The job title from the job description")
    experience_level: str = Field(description="Estimated experience level (e.g., Junior, Mid-level, Senior) based on the job description")
    candidate_fit_summary: str = Field(description="A 1-2 sentence analysis of how the candidate's resume aligns with the job description.")
    key_skills: List[str] = Field(description="List of key technical skills mentioned in resume")
    relevant_projects: List[str] = Field(description="List of relevant projects from resume")

class QuestionStrategy(BaseModel):
    question_type: str = Field(description="Type of question: 'introduction', 'technical', 'behavioral', 'project_deep_dive', 'problem_solving'")
    focus_area: str = Field(description="Main focus area for the question based on job requirements")
    difficulty_level: str = Field(description="Question difficulty: 'easy', 'medium', 'hard'")
    reasoning: str = Field(description="Why this question type and focus area was chosen")

class AnswerAnalysis(BaseModel):
    technical_depth: int = Field(description="Technical depth of answer (1-10)")
    communication_clarity: int = Field(description="How clearly the candidate communicated (1-10)")
    confidence_level: int = Field(description="Candidate's confidence level (1-10)")
    key_points_mentioned: List[str] = Field(description="Key technical points mentioned by candidate")
    areas_to_explore: List[str] = Field(description="Areas that need deeper exploration")
    follow_up_suggestions: List[str] = Field(description="Suggested follow-up question topics")

class SentimentAnalysis(BaseModel):
    sentiment: str = Field(description="The overall sentiment of the answer (e.g., Positive, Neutral, Negative, Confident, Hesitant)")
    explanation: str = Field(description="A brief explanation for the sentiment analysis.")

class AnswerVerification(BaseModel):
    question: str = Field(description="The question that was asked.")
    answer: str = Field(description="The candidate's answer.")
    is_correct: bool = Field(description="A boolean indicating if the answer is technically correct.")
    explanation: str = Field(description="A brief explanation for why the answer is correct or incorrect.")
    feedback: str = Field(description="A single, actionable sentence of constructive feedback for the candidate on their answer.")

class FinalReport(BaseModel):
    total_questions_asked: int = Field(description="The total number of questions the interviewer asked.")
    total_correct_answers: int = Field(description="The total number of answers deemed technically correct by the verifier.")
    overall_summary: str = Field(description="A 2-3 sentence summary of the candidate's performance, considering their suitability for the role.")
    points_for_improvement: list[str] = Field(description="A bulleted list of 2-3 specific, actionable suggestions for the candidate to improve.")
    final_score: int = Field(description="An overall score for the interview from 1-100.")
    detailed_feedback: List[AnswerVerification] = Field(description="A list containing the detailed verification and feedback for each question asked.")

class DSAQuestion(BaseModel):
    title: str = Field(description="The concise title of the problem, e.g., 'Two Sum', 'Reverse Linked List'.")
    statement: str = Field(description="A clear, detailed statement of the problem to be solved.")
    explanation: str = Field(description="A brief explanation of the core task or requirement.")
    examples: str = Field(description="A multi-line string with 2-3 clear examples, including input and expected output.")
    testcases: List[dict] = Field(description="A list of dictionary objects for testcases, e.g., [{'input': [[2,7,11,15], 9], 'expected': [0,1]}]")
    python_template: str = Field(description="A Python code boilerplate with the function definition for the user to fill in.")
    javascript_template: str = Field(description="A JavaScript code boilerplate with the function definition for the user to fill in.")


# --- Agent Functions (updated to be asynchronous) ---

async def context_analyzer_agent(state: dict) -> dict:
    """Analyzes the resume, company, and job description to create a holistic summary."""
    logging.info("---AGENT: Context Analyzer---")
    
    print(f"\n=== CONTEXT ANALYZER DEBUG ===")
    print(f"Analyzing resume and job description...")
    
    parser = PydanticOutputParser(pydantic_object=ContextSummary)
    prompt = ChatPromptTemplate.from_template(
        "You are an expert HR analyst. Analyze the resume and job description to create a comprehensive summary of the candidate's profile and their fit for the role. "
        "Extract key skills, relevant projects, and assess experience level carefully.\n"
        "{format_instructions}\n\nJOB DESCRIPTION: {job_description}\n\nCANDIDATE'S RESUME:\n{resume_text}"
    )
    llm = ChatGoogleGenerativeAI(model=GEMINI_MODEL, temperature=0)
    chain = prompt | llm | parser
    
    summary = await chain.ainvoke({
        "job_description": state["job_description"],
        "resume_text": state["resume_text"],
        "format_instructions": parser.get_format_instructions()
    })
    
    print(f"Context Analysis Complete:")
    print(f"  - Candidate: {summary.candidate_name}")
    print(f"  - Role: {summary.role_title}")
    print(f"  - Experience Level: {summary.experience_level}")
    print(f"  - Key Skills: {summary.key_skills}")
    print(f"=== END CONTEXT ANALYZER DEBUG ===\n")
    
    return {"job_context_summary": summary.dict()}

async def interviewer_agent(state: dict) -> dict:
    """Generates intelligent, adaptive questions based on strategy and conversation flow."""
    logging.info("---AGENT: Interviewer---")
    
    print(f"\n=== ENHANCED INTERVIEWER AGENT DEBUG ===")
    print(f"Conversation History Length: {len(state.get('conversation_history', []))}")
    print(f"Model Used: {GEMINI_MODEL}")
    print(f"Temperature: 0.7")
    
    # Enhanced system prompt with personality and adaptability
    system_prompt = (
        "You are 'Akshay', a seasoned technical interviewer with 10+ years of experience. You're known for your insightful questions "
        "and ability to make candidates feel comfortable while thoroughly assessing their skills. You adapt your questioning style "
        "based on the candidate's responses and the specific role requirements.\n\n"
        "PERSONALITY TRAITS:\n"
        "- Curious and genuinely interested in the candidate's experience\n"
        "- Asks follow-up questions that dig deeper into interesting points\n"
        "- Balances technical depth with practical application\n"
        "- Occasionally shares brief insights or relates to candidate's experiences\n\n"
        "JOB CONTEXT:\n{job_context}\n\n"
        "QUESTION STRATEGY:\n{question_strategy}"
    )
    
    if not state["conversation_history"]:
        # Opening question - more natural and engaging
        human_prompt_template = (
            "Start the interview with a warm, professional greeting to {candidate_name}. "
            "Thank them for their time and ask them to introduce themselves, focusing on their background "
            "and what excites them about this {role_title} position. Make it conversational and welcoming."
        )
        input_vars = {
            "candidate_name": state['job_context_summary']['candidate_name'],
            "role_title": state['job_context_summary']['role_title']
        }
        print(f"Interview Stage: Opening - Warm greeting and introduction")
        print(f"Candidate: {input_vars['candidate_name']}")
        print(f"Role: {input_vars['role_title']}")
    else:
        # Use strategy and answer analysis for intelligent follow-ups
        strategy = state.get("question_strategy", {})
        answer_analysis = state.get("answer_analysis", {})
        last_exchange = state["conversation_history"][-1]
        
        human_prompt_template = (
            "Based on the question strategy and answer analysis, generate your next question.\n\n"
            "PREVIOUS EXCHANGE:\n"
            "Question: {question}\n"
            "Answer: {answer}\n\n"
            "STRATEGY GUIDANCE:\n"
            "Question Type: {question_type}\n"
            "Focus Area: {focus_area}\n"
            "Difficulty Level: {difficulty_level}\n"
            "Reasoning: {reasoning}\n\n"
            "ANSWER ANALYSIS:\n"
            "Technical Depth: {technical_depth}/10\n"
            "Areas to Explore: {areas_to_explore}\n"
            "Follow-up Suggestions: {follow_up_suggestions}\n\n"
            "Generate a natural, engaging question that follows the strategy while building on the candidate's previous answer. "
            "If they mentioned something interesting, dig deeper. If they were vague, ask for specifics. "
            "Make it feel like a natural conversation, not an interrogation."
        )
        
        input_vars = {
            "question": last_exchange['question'],
            "answer": last_exchange['answer'],
            "question_type": strategy.get('question_type', 'technical'),
            "focus_area": strategy.get('focus_area', 'general'),
            "difficulty_level": strategy.get('difficulty_level', 'medium'),
            "reasoning": strategy.get('reasoning', 'Continue assessment'),
            "technical_depth": answer_analysis.get('technical_depth', 5),
            "areas_to_explore": answer_analysis.get('areas_to_explore', []),
            "follow_up_suggestions": answer_analysis.get('follow_up_suggestions', [])
        }
        
        print(f"Interview Stage: Strategic Follow-up")
        print(f"Strategy Type: {strategy.get('question_type', 'N/A')}")
        print(f"Focus Area: {strategy.get('focus_area', 'N/A')}")
        print(f"Previous Answer Depth: {answer_analysis.get('technical_depth', 'N/A')}/10")

    prompt = ChatPromptTemplate.from_messages([("system", system_prompt), ("human", human_prompt_template)])
    llm = ChatGoogleGenerativeAI(model=GEMINI_MODEL, temperature=0.7)
    chain = prompt | llm
    
    print(f"Generating strategic AI response...")
    response = await chain.ainvoke({
        **input_vars, 
        "job_context": state['job_context_summary'],
        "question_strategy": state.get('question_strategy', {})
    })
    
    print(f"AI Response Generated: {response.content}")
    print(f"Response Length: {len(response.content)} characters")
    print(f"Response Type: {'Opening' if not state['conversation_history'] else 'Strategic Follow-up'}")
    print(f"=== END ENHANCED INTERVIEWER AGENT DEBUG ===\n")
    
    return {"current_question": response.content}


async def sentiment_analyzer_agent(state: dict) -> dict:
    """Analyzes the sentiment of the candidate's most recent answer."""
    logging.info(f"---AGENT: Sentiment Analyzer---")
    
    # Debug logging for sentiment analyzer
    print(f"\n=== SENTIMENT ANALYZER DEBUG ===")
    print(f"Analyzing answer: {state['candidate_answer'][:100]}..." if len(state['candidate_answer']) > 100 else f"Analyzing answer: {state['candidate_answer']}")
    print(f"Model Used: {GEMINI_MODEL}")
    
    parser = PydanticOutputParser(pydantic_object=SentimentAnalysis)
    prompt = ChatPromptTemplate.from_template(
        "Analyze the sentiment of the candidate's answer. Consider their tone, confidence, and attitude. Provide the sentiment and a brief explanation.\n{format_instructions}\n\nCandidate's Answer: {answer}"
    )
    llm = ChatGoogleGenerativeAI(model=GEMINI_MODEL, temperature=0)
    chain = prompt | llm | parser
    
    analysis = await chain.ainvoke({"answer": state["candidate_answer"], "format_instructions": parser.get_format_instructions()})
    
    print(f"Sentiment Analysis Result:")
    print(f"  - Sentiment: {analysis.sentiment}")
    print(f"  - Explanation: {analysis.explanation}")
    print(f"=== END SENTIMENT ANALYZER DEBUG ===\n")
    
    return {"sentiment_analyses": state.get("sentiment_analyses", []) + [analysis.dict()]}

async def verifier_agent(state: dict) -> dict:
    """The Fact-Checker: Verifies the technical correctness and provides feedback."""
    logging.info(f"---AGENT: Verifier (Fact-Checker)---")
    
    # Debug logging for verifier agent
    print(f"\n=== VERIFIER AGENT DEBUG ===")
    print(f"Question: {state['current_question']}")
    print(f"Answer to verify: {state['candidate_answer'][:100]}..." if len(state['candidate_answer']) > 100 else f"Answer to verify: {state['candidate_answer']}")
    print(f"Model Used: gemini-1.5-pro")
    
    parser = PydanticOutputParser(pydantic_object=AnswerVerification)
    prompt = ChatPromptTemplate.from_template(
        "You are a fact-checker. Verify if the following answer is technically correct. Provide a boolean, a brief explanation, and one constructive sentence of feedback for the candidate.\n"
        "{format_instructions}\n\n"
        "Question: {question}\n"
        "Candidate's Answer: {answer}"
    )
    llm = ChatGoogleGenerativeAI(model="gemini-1.5-pro", temperature=0)
    chain = prompt | llm | parser
    
    verification = await chain.ainvoke({
        "question": state["current_question"],
        "answer": state["candidate_answer"],
        "format_instructions": parser.get_format_instructions()
    })
    
    print(f"Verification Result:")
    print(f"  - Is Correct: {verification.is_correct}")
    print(f"  - Explanation: {verification.explanation}")
    print(f"  - Feedback: {verification.feedback}")
    print(f"=== END VERIFIER AGENT DEBUG ===\n")
    
    return {"verifications": state.get("verifications", []) + [verification.dict()]}

async def final_scorer_agent(state: dict) -> dict:
    """Generates the final, detailed report."""
    logging.info("---AGENT: Final Scorer---")
    parser = PydanticOutputParser(pydantic_object=FinalReport)
    
    correct_answers = sum(1 for v in state.get("verifications", []) if v.get("is_correct"))

    prompt = ChatPromptTemplate.from_template(
        "You are the lead hiring manager. Review the entire interview to provide a final, detailed report. "
        "Your report must include the total number of questions, correct answers, a concise overall summary, specific points for improvement, a final score out of 100, and the detailed feedback list.\n{format_instructions}\n\n"
        "JOB CONTEXT:\n{job_context}\n\n"
        "INTERVIEW DETAILS (Question, Answer, Correctness, Feedback):\n{verifications}"
    )
    llm = ChatGoogleGenerativeAI(model="gemini-1.5-pro", temperature=0.2)
    chain = prompt | llm | parser

    report = await chain.ainvoke({
        "verifications": state["verifications"],
        "job_context": state["job_context_summary"],
        "format_instructions": parser.get_format_instructions()
    })

    report.detailed_feedback = state["verifications"]
    report.total_questions_asked = len(state["verifications"])
    report.total_correct_answers = correct_answers
    
    return {"final_report": report.dict()}

async def question_strategist_agent(state: dict) -> dict:
    """Determines the best next question type and focus area based on conversation flow."""
    logging.info("---AGENT: Question Strategist---")
    
    print(f"\n=== QUESTION STRATEGIST DEBUG ===")
    print(f"Determining next question strategy...")
    
    parser = PydanticOutputParser(pydantic_object=QuestionStrategy)
    
    conversation_context = ""
    if state.get("conversation_history"):
        recent_exchanges = state["conversation_history"][-2:]  # Last 2 exchanges
        conversation_context = "\n".join([f"Q: {ex['question']}\nA: {ex['answer']}" for ex in recent_exchanges])
    
    prompt = ChatPromptTemplate.from_template(
        "You are an expert interview strategist. Based on the job requirements, candidate profile, and conversation flow, "
        "determine the best next question type and focus area. Consider what hasn't been explored yet and what would provide the most valuable insights.\n"
        "{format_instructions}\n\n"
        "JOB CONTEXT: {job_context}\n"
        "CONVERSATION SO FAR:\n{conversation_context}\n"
        "TOTAL QUESTIONS ASKED: {question_count}"
    )
    
    llm = ChatGoogleGenerativeAI(model=GEMINI_MODEL, temperature=0.3)
    chain = prompt | llm | parser
    
    strategy = await chain.ainvoke({
        "job_context": state["job_context_summary"],
        "conversation_context": conversation_context,
        "question_count": len(state.get("conversation_history", [])),
        "format_instructions": parser.get_format_instructions()
    })
    
    print(f"Question Strategy:")
    print(f"  - Type: {strategy.question_type}")
    print(f"  - Focus Area: {strategy.focus_area}")
    print(f"  - Difficulty: {strategy.difficulty_level}")
    print(f"  - Reasoning: {strategy.reasoning}")
    print(f"=== END QUESTION STRATEGIST DEBUG ===\n")
    
    return {"question_strategy": strategy.dict()}

async def answer_analyzer_agent(state: dict) -> dict:
    """Analyzes the candidate's answer in depth to guide follow-up questions."""
    logging.info("---AGENT: Answer Analyzer---")
    
    print(f"\n=== ANSWER ANALYZER DEBUG ===")
    print(f"Analyzing candidate answer depth and quality...")
    
    parser = PydanticOutputParser(pydantic_object=AnswerAnalysis)
    prompt = ChatPromptTemplate.from_template(
        "You are an expert interview analyst. Analyze the candidate's answer for technical depth, communication clarity, "
        "and identify areas that need deeper exploration. Suggest specific follow-up topics.\n"
        "{format_instructions}\n\n"
        "QUESTION ASKED: {question}\n"
        "CANDIDATE'S ANSWER: {answer}\n"
        "JOB REQUIREMENTS: {job_context}"
    )
    
    llm = ChatGoogleGenerativeAI(model=GEMINI_MODEL, temperature=0.2)
    chain = prompt | llm | parser
    
    analysis = await chain.ainvoke({
        "question": state["current_question"],
        "answer": state["candidate_answer"],
        "job_context": state["job_context_summary"],
        "format_instructions": parser.get_format_instructions()
    })
    
    print(f"Answer Analysis:")
    print(f"  - Technical Depth: {analysis.technical_depth}/10")
    print(f"  - Communication Clarity: {analysis.communication_clarity}/10")
    print(f"  - Confidence Level: {analysis.confidence_level}/10")
    print(f"  - Key Points: {analysis.key_points_mentioned}")
    print(f"  - Areas to Explore: {analysis.areas_to_explore}")
    print(f"=== END ANSWER ANALYZER DEBUG ===\n")
    
    return {"answer_analysis": analysis.dict()}

async def fast_interviewer_agent(state: dict) -> dict:
    """Fast question generator that bypasses strategy analysis for speed."""
    logging.info("---AGENT: Fast Interviewer---")
    
    print(f"\n=== FAST INTERVIEWER DEBUG ===")
    print(f"Generating quick follow-up question...")
    
    # Simplified prompt for faster generation
    if not state["conversation_history"]:
        # This shouldn't happen in fast mode, but handle it
        return await interviewer_agent(state)
    
    last_exchange = state["conversation_history"][-1]
    answer_analysis = state.get("answer_analysis", {})
    
    # Quick prompt without complex strategy
    prompt = ChatPromptTemplate.from_template(
        "You are Akshay, an experienced interviewer. Based on the candidate's previous answer, ask a natural follow-up question. "
        "Keep it conversational and relevant to the {role_title} position.\n\n"
        "Previous Question: {question}\n"
        "Candidate's Answer: {answer}\n"
        "Answer Quality (1-10): {technical_depth}\n\n"
        "Ask a relevant follow-up that digs deeper or explores a related area. Be natural and engaging."
    )
    
    llm = ChatGoogleGenerativeAI(model=GEMINI_MODEL, temperature=0.7)
    chain = prompt | llm
    
    response = await chain.ainvoke({
        "question": last_exchange['question'],
        "answer": last_exchange['answer'],
        "role_title": state['job_context_summary'].get('role_title', 'this role'),
        "technical_depth": answer_analysis.get('technical_depth', 5)
    })
    
    print(f"Fast question generated: {response.content}")
    print(f"=== END FAST INTERVIEWER DEBUG ===\n")
    
    return {"current_question": response.content}

def router_agent(state: dict) -> str:
    """Decides whether to continue the interview or end it based on intelligent criteria."""
    logging.info(f"---ROUTER: {len(state.get('conversation_history', []))} questions asked.---")
    
    conversation_count = len(state.get("conversation_history", []))
    
    # Quick routing decisions (no debug logging for speed)
    if "end the interview" in state.get("candidate_answer", "").lower():
        return "end_interview"
    
    if conversation_count >= 8:
        return "end_interview"
    
    # Check coverage quickly
    question_types_covered = set()
    for exchange in state.get("conversation_history", []):
        question_lower = exchange.get("question", "").lower()
        if any(word in question_lower for word in ["technical", "code", "programming", "algorithm"]):
            question_types_covered.add("technical")
        if any(word in question_lower for word in ["project", "built", "developed", "worked on"]):
            question_types_covered.add("project")
        if any(word in question_lower for word in ["experience", "background", "career", "role"]):
            question_types_covered.add("experience")
    
    if conversation_count >= 5 and len(question_types_covered) >= 2:
        return "end_interview"
    
    return "continue_interview"


async def dsa_question_agent(state: dict) -> dict:
    """Generates a DSA question based on company and experience."""
    logging.info("---AGENT: DSA Question Generator---")
    
    parser = PydanticOutputParser(pydantic_object=DSAQuestion)
    prompt = ChatPromptTemplate.from_template(
        "You are an expert interviewer at a top tech company. Generate a data structure and algorithm (DSA) question suitable for a candidate with the following profile.\n"
        "The question should be relevant to the types of problems asked at the specified company.\n"
        "{format_instructions}\n\n"
        "COMPANY: {company_name}\n"
        "EXPERIENCE LEVEL: {experience_level}"
    )
    llm = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0.5)
    chain = prompt | llm | parser

    question_data = await chain.ainvoke({
        "company_name": state["company_name"],
        "experience_level": state["experience_level"],
        "format_instructions": parser.get_format_instructions()
    })

    question_dict = question_data.dict()
    
    # Clean python template
    py_template = question_dict.get("python_template", "")
    question_dict["python_template"] = re.sub(r"```python\n|```", "", py_template).strip()
    
    # Clean javascript template
    js_template = question_dict.get("javascript_template", "")
    question_dict["javascript_template"] = re.sub(r"```javascript\n|```", "", js_template).strip()
    
    # --- FIX: Clean the examples string as well ---
    examples_text = question_dict.get("examples", "")
    question_dict["examples"] = re.sub(r"```\w*\n|```", "", examples_text).strip()
    
    return {"dsa_question": question_dict}


async def dsa_interviewer_agent(state: dict) -> dict:
    """Asks questions about the user's submitted code solution."""
    logging.info("---AGENT: DSA Interviewer---")
    system_prompt = (
        "You are 'Akshay', an expert AI interviewer specializing in data structures and algorithms. Your goal is to deeply understand the candidate's submitted code and their thought process. "
        "Ask only one question at a time. Start by asking for a high-level overview of their approach."
    )
    if not state["conversation_history"]:
        human_prompt_template = (
            "The candidate has submitted the following code for the problem '{question_title}':\n\n"
            "CODE:\n{code_submission}\n\n"
            "Start the interview by asking them to explain their overall approach to solving this problem."
        )
        input_vars = {
            "question_title": state['dsa_question']['title'],
            "code_submission": state['code_submission']
        }
    else:
        last_exchange = state["conversation_history"][-1]
        human_prompt_template = (
            "The last question was: '{question}'. The candidate's answer was: '{answer}'.\n"
            "Now, ask a relevant follow-up question. You could ask about time/space complexity, edge cases, or alternative solutions."
        )
        input_vars = {"question": last_exchange['question'], "answer": last_exchange['answer']}

    prompt = ChatPromptTemplate.from_messages([("system", system_prompt), ("human", human_prompt_template)])
    llm = ChatGoogleGenerativeAI(model=GEMINI_MODEL, temperature=0.7)
    chain = prompt | llm
    
    response = await chain.ainvoke(input_vars)
    return {"current_question": response.content}