from sqlalchemy import Column, Integer, Text,String, JSON
from core.database import Base

class Resume(Base):
    __tablename__ = "resumes"

    interview_id = Column(Integer, primary_key=True, index=True)
    raw_resume = Column(Text, nullable=False)
    
    # --- NEW COLUMNS ---
    company_info = Column(Text, nullable=True)
    job_description = Column(Text, nullable=True)

class DSAInterview(Base):
    __tablename__ = "dsa_interviews"
    dsa_interview_id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String)
    experience_level = Column(String)
    generated_question = Column(JSON)
    code_submission = Column(String)
    evaluation = Column(JSON)