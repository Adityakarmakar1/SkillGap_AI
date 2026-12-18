"""SkillGap AI — complete workforce skill intelligence platform (PRD phases 1-9).
Honesty: mentioned != verified; gap numbers deterministic; missing evidence =
insufficient_evidence; integrations/LLM/email report Not configured without
credentials; dashboard numbers from stored records only, denominators shown."""
import csv, io, json, os, secrets, time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
import bcrypt, jwt
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session
from . import models as M
from . import services as S

JWT_SECRET = os.environ.get("JWT_SECRET", "dev-only-change-me")
ROLES = ["super_admin","org_admin","hr_manager","department_manager","employee"]
HR_ROLES = {"super_admin","org_admin","hr_manager"}
ADMIN_ROLES = {"super_admin","org_admin"}
app = FastAPI(title="SkillGap AI", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=os.environ.get("CORS_ORIGINS","*").split(","),
                   allow_methods=["*"], allow_headers=["*"])
_hits = defaultdict(list)

@app.middleware("http")
async def guard(request: Request, call_next):
    ip = request.client.host if request.client else "?"
    t = time.time(); _hits[ip] = [x for x in _hits[ip] if t-x < 60]
    if len(_hits) > 10000:  # prune idle IPs so the map cannot grow forever
        for k in [k for k,v in _hits.items() if not v or t-v[-1] >= 60]:
            del _hits[k]
    if len(_hits[ip]) >= int(os.environ.get("RATE_LIMIT_PER_MIN","600")):
        return Response(json.dumps({"detail":"Too many requests, please slow down"}),
                        status_code=429, media_type="application/json")
    _hits[ip].append(t)
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"]="nosniff"
    resp.headers["X-Frame-Options"]="DENY"
    resp.headers["Referrer-Policy"]="no-referrer"
    return resp

def get_db():
    db = M.SessionLocal()
    try: yield db
    finally: db.close()

def hash_pw(pw): return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()
def check_pw(pw, h):
    try: return bcrypt.checkpw(pw.encode(), h.encode())
    except Exception: return False
def make_token(user):
    return jwt.encode({"sub":str(user.id),"org":user.organization_id,"role":user.role,
        "exp":datetime.now(timezone.utc)+timedelta(days=7)}, JWT_SECRET, algorithm="HS256")

def current_user(authorization: str = Header(default=""), db: Session = Depends(get_db)):
    if not authorization.startswith("Bearer "): raise HTTPException(401,"Please sign in")
    try:
        payload = jwt.decode(authorization[7:], JWT_SECRET, algorithms=["HS256"])
        user_id = int(payload["sub"])
    except Exception: raise HTTPException(401,"Session expired, please sign in again")
    user = db.get(M.User, user_id)
    if not user: raise HTTPException(401,"User not found")
    return user

# ------------------------------------------------------------ validation
def bad(msg): raise HTTPException(400,msg)
def req_str(body,field,label=None):
    v=body.get(field) if isinstance(body,dict) else None
    if not isinstance(v,str) or not v.strip(): bad(f"{label or field} is required")
    return v.strip()
def opt_str(body,field,default=""):
    v=body.get(field,default) if isinstance(body,dict) else default
    if v is None: return default
    if not isinstance(v,str): bad(f"{field} must be text")
    return v
def valid_email(v,label="Email"):
    v=(v or "").strip().lower() if isinstance(v,str) else ""
    if "@" not in v or v.startswith("@") or v.endswith("@") or " " in v or "." not in v.split("@")[-1]:
        bad(f"{label} must be a valid email address")
    return v
def level_int(v,label="Level",default=None):
    if v is None or v=="":
        if default is not None: return default
        bad(f"{label} is required")
    try: n=int(v)
    except (TypeError,ValueError): bad(f"{label} must be a number from 1 to 5")
    if isinstance(v,bool) or n<1 or n>5: bad(f"{label} must be from 1 to 5")
    return n
def num(v,label,default=0.0,minimum=None):
    if v is None or v=="": return default
    try: n=float(v)
    except (TypeError,ValueError): bad(f"{label} must be a number")
    if isinstance(v,bool) or (minimum is not None and n<minimum): bad(f"{label} is out of range")
    return n
def check_password(pw):
    if not isinstance(pw,str) or len(pw)<6: bad("Password must be at least 6 characters")
    return pw

def require(user, roles):
    if user.role not in roles and user.role != "super_admin":
        raise HTTPException(403,"You don't have permission for this action")

def audit(db,user,action,detail=""):
    db.add(M.AuditLog(organization_id=user.organization_id if user else None,
                      actor=user.email if user else "system", action=action, detail=detail))
def notify(db,org_id,title,body,role_target="hr_manager",user_id=None,employee_id=None):
    """One row per recipient so is_read is per-person (a shared role row
    meant one HR marking a notice read cleared it for every HR user).
    employee_id targets only that employee's linked user account; if they
    have none, HR gets the notice instead of every employee seeing it."""
    if employee_id is not None and user_id is None:
        linked=db.query(M.User).filter_by(organization_id=org_id,employee_id=employee_id).first()
        if linked: user_id=linked.id
        else: role_target="hr_manager"
    if user_id is not None:
        db.add(M.Notification(organization_id=org_id,title=title,body=body,
                              role_target=role_target,user_id=user_id)); return
    roles=HR_ROLES if role_target=="hr_manager" else {role_target}
    recipients=[u for u in db.query(M.User).filter_by(organization_id=org_id).all()
                if u.role in roles]
    if not recipients:  # e.g. during seeding, before users are flushed
        db.add(M.Notification(organization_id=org_id,title=title,body=body,
                              role_target=role_target)); return
    for u in recipients:
        db.add(M.Notification(organization_id=org_id,title=title,body=body,
                              role_target=role_target,user_id=u.id))
def user_out(u):
    return {"id":u.id,"email":u.email,"name":u.name,"role":u.role,"organization_id":u.organization_id,
            "employee_id":u.employee_id,"department":u.department,"email_verified":u.email_verified}
def org_out(db,org_id):
    org = db.get(M.Organization,org_id) if org_id else None
    return {"id":org.id,"name":org.name,"plan":org.plan} if org else None

def seed(db):
    if db.query(M.Organization).first(): return
    org = M.Organization(name="Demo Company"); db.add(org); db.flush(); oid = org.id
    for level,name,desc in S.DEFAULT_LEVELS:
        db.add(M.ProficiencyLevel(organization_id=oid,level=level,name=name,description=desc))
    for c in sorted({c for c,_ in S.TAXONOMY.values()}):
        db.add(M.SkillCategory(organization_id=oid,name=c))
    skill_ids={}
    for name,(cat,aliases) in S.TAXONOMY.items():
        sk=M.Skill(organization_id=oid,name=name,category=cat,aliases_json=json.dumps(aliases),description=f"{name} ({cat})")
        db.add(sk); db.flush(); skill_ids[name]=sk.id
    role_ids={}
    for key in ("data_engineer","ai_builder"):
        tpl=S.ROLE_TEMPLATES[key]
        role=M.JobRole(organization_id=oid,name=tpl["name"],description=tpl["description"])
        db.add(role); db.flush(); role_ids[tpl["name"]]=role.id
        for sname,lvl,weight,mand,minlvl in tpl["competencies"]:
            db.add(M.RoleCompetency(organization_id=oid,job_role_id=role.id,skill_id=skill_ids.get(sname),
                skill_name=sname,required_level=lvl,weight=weight,mandatory=mand,min_level=minlvl))
    for dept in ("Engineering","Data","Product"):
        db.add(M.Department(organization_id=oid,name=dept))
    emp_ids={}
    for i,(name,email,dept,designation,role_name,years,resume) in enumerate(S.SEED_EMPLOYEES):
        emp=M.Employee(organization_id=oid,full_name=name,email=email,department=dept,designation=designation,
            job_role_id=role_ids[role_name],years_experience=years,resume_text=resume,
            date_of_joining="2023-01-15",manager_name="Demo Manager")
        db.add(emp); db.flush(); emp_ids[name]=emp.id
        approve = i<4
        for s in S.extract_local(resume):
            db.add(M.EmployeeSkill(organization_id=oid,employee_id=emp.id,skill_id=skill_ids.get(s["skill_name"]),
                skill_name=s["skill_name"],category=s["category"],claimed_level=s["claimed_level"],
                verified_level=s["claimed_level"] if approve else None,
                tier="manager_validated" if approve else "mentioned",evidence=s["evidence"],
                confidence=s["confidence"],verification_status="approved" if approve else "pending_review",
                source="resume_extraction"))
    for sname in S.TAXONOMY:
        db.add(M.LearningResource(organization_id=oid,title=f"Internal module: {sname} Foundations",
            skill_name=sname,type="internal_module",duration="1-2 weeks",difficulty="Intermediate"))
    for email,name,role,emp_id in [
        ("super@demo.skillgap.ai","Platform Admin","super_admin",None),
        ("admin@demo.skillgap.ai","Org Admin","org_admin",None),
        ("hr@demo.skillgap.ai","HR Manager","hr_manager",None),
        ("manager@demo.skillgap.ai","Department Manager","department_manager",None),
        ("employee@demo.skillgap.ai","Priya Sharma","employee",emp_ids["Priya Sharma"])]:
        db.add(M.User(organization_id=oid,email=email,name=name,role=role,password_hash=hash_pw("Demo@123"),
                      employee_id=emp_id,department="Engineering",email_verified=True))
    a=M.Assessment(organization_id=oid,title="Python level check",skill_name="Python",level=3)
    db.add(a); db.flush()
    for prompt,options,correct in [
        ("Which structure is immutable?",["list","dict","tuple","set"],2),
        ("What does a generator yield?",["All values at once","One value at a time","A file","A thread"],1),
        ("Scenario: process a 10GB CSV on a small machine. Best approach?",
         ["Load all into a list","Stream row by row with an iterator","Use recursion","Store in a dict"],1)]:
        db.add(M.AssessmentQuestion(organization_id=oid,assessment_id=a.id,type="mcq",prompt=prompt,
                                    options_json=json.dumps(options),correct_index=correct))
    db.add(M.AssessmentQuestion(organization_id=oid,assessment_id=a.id,type="scenario",
        prompt="Describe how you would debug a slow Python data pipeline.",options_json="[]",
        correct_index=None,rubric="Profiling, bottleneck isolation, chunking; human review."))
    notify(db,oid,"Welcome to SkillGap AI","Two employees have skills waiting for your review.","hr_manager")
    db.commit()

@app.on_event("startup")
def startup():
    M.Base.metadata.create_all(M.engine)
    db=M.SessionLocal()
    try: seed(db)
    finally: db.close()

@app.get("/health")
def health(db:Session=Depends(get_db)):
    try:
        db.query(M.Organization).first(); db_ok=True
    except Exception:
        db_ok=False
    return {"status":"ok" if db_ok else "degraded","service":"skillgap-ai","database":db_ok,
            "llm_configured":bool(os.environ.get("GROQ_API_KEY") or os.environ.get("OPENAI_API_KEY") or os.environ.get("GEMINI_API_KEY"))}

class RegisterIn(BaseModel):
    email:str; password:str; name:str; org_name:str
class LoginIn(BaseModel):
    email:str; password:str

@app.post("/api/v1/auth/register")
def register(body:RegisterIn, db:Session=Depends(get_db)):
    email=valid_email(body.email); check_password(body.password)
    if not body.name.strip(): bad("Name is required")
    if not body.org_name.strip(): bad("Organisation name is required")
    if db.query(M.User).filter_by(email=email).first():
        raise HTTPException(400,"An account with this email already exists")
    org=M.Organization(name=body.org_name.strip()); db.add(org); db.flush()
    for level,name,desc in S.DEFAULT_LEVELS:
        db.add(M.ProficiencyLevel(organization_id=org.id,level=level,name=name,description=desc))
    for c in sorted({c for c,_ in S.TAXONOMY.values()}):
        db.add(M.SkillCategory(organization_id=org.id,name=c))
    for name,(cat,aliases) in S.TAXONOMY.items():
        db.add(M.Skill(organization_id=org.id,name=name,category=cat,aliases_json=json.dumps(aliases)))
        db.add(M.LearningResource(organization_id=org.id,title=f"Internal module: {name} Foundations",
            skill_name=name,type="internal_module",duration="1-2 weeks",difficulty="Intermediate"))
    user=M.User(organization_id=org.id,email=email,name=body.name.strip(),role="org_admin",
                password_hash=hash_pw(body.password),verify_token=secrets.token_urlsafe(24))
    db.add(user); db.commit(); db.refresh(user); audit(db,user,"register",org.name); db.commit()
    smtp=bool(os.environ.get("SMTP_HOST"))
    return {"token":make_token(user),"user":user_out(user),"organization":org_out(db,org.id),
            "email_verification":"sent" if smtp else "dev_mode_token_issued",
            "dev_verify_token":None if smtp else user.verify_token}

@app.post("/api/v1/auth/login")
def login(body:LoginIn, db:Session=Depends(get_db)):
    user=db.query(M.User).filter_by(email=(body.email or "").strip().lower()).first()
    if not user or not check_pw(body.password,user.password_hash):
        raise HTTPException(401,"Email or password is incorrect")
    audit(db,user,"login"); db.commit()
    return {"token":make_token(user),"user":user_out(user),"organization":org_out(db,user.organization_id)}

@app.get("/api/v1/auth/me")
def me(user=Depends(current_user), db:Session=Depends(get_db)):
    return {"user":user_out(user),"organization":org_out(db,user.organization_id)}

@app.post("/api/v1/auth/verify-email")
def verify_email(body:dict, db:Session=Depends(get_db)):
    token=body.get("token") if isinstance(body,dict) else None
    user=db.query(M.User).filter_by(verify_token=token).first() if token else None
    if not user: raise HTTPException(400,"Invalid verification link")
    user.email_verified=True; user.verify_token=None; db.commit(); return {"ok":True}

@app.post("/api/v1/auth/forgot-password")
def forgot(body:dict, db:Session=Depends(get_db)):
    user=db.query(M.User).filter_by(email=str(body.get("email","")).strip().lower()).first()
    if user: user.reset_token=secrets.token_urlsafe(24); db.commit()
    smtp=bool(os.environ.get("SMTP_HOST"))
    return {"message":"If that email exists, a reset link has been sent.",
            "dev_token":user.reset_token if user and not smtp else None,
            "email_delivery":"smtp" if smtp else "not_configured_dev_mode"}

@app.post("/api/v1/auth/reset-password")
def reset_pw(body:dict, db:Session=Depends(get_db)):
    token=body.get("token") if isinstance(body,dict) else None
    user=db.query(M.User).filter_by(reset_token=token).first() if token else None
    if not user: raise HTTPException(400,"Invalid or expired reset link")
    user.password_hash=hash_pw(check_password(body.get("new_password"))); user.reset_token=None
    audit(db,user,"password_reset"); db.commit(); return {"ok":True}

@app.get("/api/v1/organizations/me")
def org_me(user=Depends(current_user), db:Session=Depends(get_db)):
    return org_out(db,user.organization_id)

@app.patch("/api/v1/organizations/me")
def org_patch(body:dict, user=Depends(current_user), db:Session=Depends(get_db)):
    require(user,ADMIN_ROLES); org=db.get(M.Organization,user.organization_id)
    if not org: raise HTTPException(404,"Organisation not found")
    if "name" in body: org.name=req_str(body,"name","Organisation name")
    audit(db,user,"org_update",org.name); db.commit(); return org_out(db,org.id)

@app.get("/api/v1/organizations/members")
def members(user=Depends(current_user), db:Session=Depends(get_db)):
    require(user,HR_ROLES|{"department_manager"})
    return [user_out(u) for u in db.query(M.User).filter_by(organization_id=user.organization_id).all()]

@app.post("/api/v1/organizations/invitations")
def invite(body:dict, user=Depends(current_user), db:Session=Depends(get_db)):
    require(user,ADMIN_ROLES); role=body.get("role","employee")
    if role not in ROLES or role=="super_admin": raise HTTPException(400,"Invalid role")
    email=valid_email(body.get("email"))
    if db.query(M.User).filter_by(email=email).first():
        raise HTTPException(400,"An account with this email already exists")
    inv=db.query(M.Invitation).filter_by(organization_id=user.organization_id,
                                         email=email,status="pending").first()
    if inv:  # double-submit: return the same pending invite, no duplicate tokens
        return {"token":inv.token,"invite_link":f"/accept-invite?token={inv.token}",
                "email_delivery":"smtp" if os.environ.get("SMTP_HOST") else "not_configured_share_link_manually",
                "note":"already invited"}
    inv=M.Invitation(organization_id=user.organization_id,email=email,role=role,
                     token=secrets.token_urlsafe(24),invited_by=user.id)
    db.add(inv); audit(db,user,"invite",f"{email} as {role}"); db.commit()
    return {"token":inv.token,"invite_link":f"/accept-invite?token={inv.token}",
            "email_delivery":"smtp" if os.environ.get("SMTP_HOST") else "not_configured_share_link_manually"}

@app.get("/api/v1/organizations/invitations")
def invitations(user=Depends(current_user), db:Session=Depends(get_db)):
    require(user,ADMIN_ROLES)
    return [{"id":i.id,"email":i.email,"role":i.role,"status":i.status,"created_at":i.created_at.isoformat()}
            for i in db.query(M.Invitation).filter_by(organization_id=user.organization_id).all()]

@app.post("/api/v1/invitations/{token}/accept")
def accept_invite(token:str, body:dict, db:Session=Depends(get_db)):
    inv=db.query(M.Invitation).filter_by(token=token,status="pending").first()
    if not inv: raise HTTPException(400,"Invitation not found or already used")
    if db.query(M.User).filter_by(email=inv.email).first():
        raise HTTPException(400,"Account already exists for this email")
    user=M.User(organization_id=inv.organization_id,email=inv.email,
                name=opt_str(body,"name",inv.email).strip() or inv.email,
                role=inv.role,password_hash=hash_pw(check_password(body.get("password"))),
                email_verified=True)
    inv.status="accepted"; db.add(user); db.commit(); db.refresh(user)
    return {"token":make_token(user),"user":user_out(user),"organization":org_out(db,user.organization_id)}

# ------------------------------------------------------------ helpers: gap
def role_competencies(db, role_id):
    rows=db.query(M.RoleCompetency).filter_by(job_role_id=role_id).all()
    return [{"skill_id":r.skill_id,"skill_name":r.skill_name,"required_level":r.required_level,
             "weight":r.weight,"mandatory":r.mandatory,"min_level":r.min_level} for r in rows]

def employee_skill_maps(db, emp_id):
    verified, claimed = {}, {}
    for es in db.query(M.EmployeeSkill).filter_by(employee_id=emp_id).all():
        if es.verification_status=="rejected": continue
        if es.verified_level is not None:
            verified[es.skill_name]=max(verified.get(es.skill_name,0),es.verified_level)
        if es.claimed_level is not None:
            claimed[es.skill_name]=max(claimed.get(es.skill_name,0),es.claimed_level)
    return verified, claimed

def compute_gap(db, emp):
    role=db.get(M.JobRole,emp.job_role_id) if emp.job_role_id else None
    required=role_competencies(db,emp.job_role_id) if role else []
    verified,claimed=employee_skill_maps(db,emp.id)
    items,alignment=S.score_gaps(required,verified,claimed,emp.full_name,role.name if role else "the role")
    pending=db.query(M.EmployeeSkill).filter_by(employee_id=emp.id,verification_status="pending_review").count()
    summary={st:sum(1 for i in items if i["state"]==st) for st in
             ("no_gap","confirmed_gap","potential_gap","insufficient_evidence")}
    # No role/competencies, or no evidence at all, is "unknown" — never
    # "ready" (free 100%) and never "needs training" (unknown != lacking).
    if not items or summary["insufficient_evidence"]==len(items):
        light="unknown"
    else:
        light=S.traffic_light(alignment,pending)
    return {"employee_id":emp.id,"employee_name":emp.full_name,"role_name":role.name if role else None,
            "alignment_score":alignment,"traffic_light":light,
            "pending_reviews":pending,"items":items,"summary":summary}

def store_gap(db, emp, trigger="manual"):
    gap=compute_gap(db,emp)
    rec=M.GapAnalysis(organization_id=emp.organization_id,employee_id=emp.id,job_role_id=emp.job_role_id,
                      alignment_score=gap["alignment_score"],details_json=json.dumps(gap),trigger=trigger)
    db.add(rec); db.commit(); gap["analysis_id"]=rec.id; return gap

def get_employee_scoped(db,user,emp_id):
    emp=db.get(M.Employee,emp_id)
    if not emp or emp.organization_id!=user.organization_id:
        raise HTTPException(404,"Employee not found")
    if user.role=="employee" and user.employee_id!=emp.id:
        raise HTTPException(403,"You can only view your own profile")
    if user.role=="department_manager" and (not user.department or emp.department!=user.department):
        raise HTTPException(403,"You can only view your department")
    return emp

def validate_job_role(db,user,role_id):
    if role_id is None or role_id=="": return None
    try: role_id=int(role_id)
    except (TypeError,ValueError): bad("job_role_id must be a number")
    role=db.get(M.JobRole,role_id)
    if not role or role.organization_id!=user.organization_id:
        bad("Selected job role does not exist in your organisation")
    return role_id
def check_employee_email(db,user,email,exclude_id=None):
    if not email: return ""
    email=valid_email(email)
    q=db.query(M.Employee).filter_by(organization_id=user.organization_id,email=email)
    if exclude_id: q=q.filter(M.Employee.id!=exclude_id)
    if q.first(): bad("An employee with this email already exists")
    return email

def csv_safe(v):
    """Neutralise spreadsheet formula injection in exported cells."""
    if isinstance(v,str) and v[:1] in ("=","+","-","@","\t","\r"):
        return "'"+v
    return v

def emp_out(db,emp):
    role=db.get(M.JobRole,emp.job_role_id) if emp.job_role_id else None
    gap=compute_gap(db,emp)
    return {"id":emp.id,"full_name":emp.full_name,"email":emp.email,"department":emp.department,
            "designation":emp.designation,"job_role_id":emp.job_role_id,
            "job_role_name":role.name if role else None,"status":emp.status,
            "years_experience":emp.years_experience,"manager_name":emp.manager_name,
            "date_of_joining":emp.date_of_joining,"education":emp.education,
            "certifications":emp.certifications,"resume_text":emp.resume_text,
            "alignment_score":gap["alignment_score"],"traffic_light":gap["traffic_light"],
            "pending_reviews":gap["pending_reviews"]}

# ------------------------------------------------------------ P2 employees
@app.get("/api/v1/employees")
def list_employees(q:str="",department:str="",status:str="active",limit:int=0,offset:int=0,
                   user=Depends(current_user),db:Session=Depends(get_db)):
    if status not in ("active","archived",""): bad("status must be active or archived")
    if limit<0 or limit>1000 or offset<0: bad("limit must be 0-1000 and offset >= 0")
    query=db.query(M.Employee).filter_by(organization_id=user.organization_id)
    if status: query=query.filter_by(status=status)
    if department: query=query.filter_by(department=department)
    rows=query.order_by(M.Employee.id).all()
    if user.role=="employee": rows=[e for e in rows if e.id==user.employee_id]
    if user.role=="department_manager":
        rows=[e for e in rows if user.department and e.department==user.department]
    if q:
        ql=q.lower()[:200]
        rows=[e for e in rows if ql in " ".join(
            str(x or "") for x in (e.full_name,e.email,e.department,e.designation)).lower()]
    if offset: rows=rows[offset:]
    if limit: rows=rows[:limit]
    return [emp_out(db,e) for e in rows]

@app.post("/api/v1/employees")
def create_employee(body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    emp=M.Employee(organization_id=user.organization_id,
        full_name=req_str(body,"full_name","Full name"),
        email=check_employee_email(db,user,opt_str(body,"email").strip()),
        department=opt_str(body,"department"),designation=opt_str(body,"designation"),
        job_role_id=validate_job_role(db,user,body.get("job_role_id")),
        manager_name=opt_str(body,"manager_name"),
        years_experience=num(body.get("years_experience"),"Years of experience",0,minimum=0),
        date_of_joining=opt_str(body,"date_of_joining"),education=opt_str(body,"education"),
        certifications=opt_str(body,"certifications"),resume_text=opt_str(body,"resume_text")[:100000])
    db.add(emp); db.commit(); db.refresh(emp); audit(db,user,"employee_create",emp.full_name); db.commit()
    return emp_out(db,emp)

@app.get("/api/v1/employees/export.csv")
def export_employees(user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    buf=io.StringIO(); w=csv.writer(buf)
    w.writerow(["full_name","email","department","designation","job_role","status","years_experience","alignment_score"])
    for e in db.query(M.Employee).filter_by(organization_id=user.organization_id).all():
        o=emp_out(db,e); w.writerow([csv_safe(x) for x in
            (o["full_name"],o["email"],o["department"],o["designation"],
             o["job_role_name"],o["status"],o["years_experience"],o["alignment_score"])])
    return PlainTextResponse(buf.getvalue(),media_type="text/csv",
        headers={"Content-Disposition":"attachment; filename=employees.csv"})

@app.get("/api/v1/employees/{emp_id}")
def get_employee(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    emp=get_employee_scoped(db,user,emp_id); out=emp_out(db,emp); out["gap"]=compute_gap(db,emp); return out

@app.patch("/api/v1/employees/{emp_id}")
def patch_employee(emp_id:int,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); emp=get_employee_scoped(db,user,emp_id)
    if "full_name" in body: emp.full_name=req_str(body,"full_name","Full name")
    if "email" in body: emp.email=check_employee_email(db,user,opt_str(body,"email").strip(),emp.id)
    if "job_role_id" in body: emp.job_role_id=validate_job_role(db,user,body.get("job_role_id"))
    if "years_experience" in body:
        emp.years_experience=num(body.get("years_experience"),"Years of experience",0,minimum=0)
    if "status" in body:
        if body["status"] not in ("active","archived"): bad("status must be active or archived")
        emp.status=body["status"]
    for f in ("department","designation","manager_name","date_of_joining",
              "education","certifications","resume_text"):
        if f in body: setattr(emp,f,opt_str(body,f)[:100000] if f=="resume_text" else opt_str(body,f))
    audit(db,user,"employee_update",emp.full_name); db.commit(); return emp_out(db,emp)

@app.delete("/api/v1/employees/{emp_id}")
def archive_employee(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); emp=get_employee_scoped(db,user,emp_id)
    emp.status="archived"; audit(db,user,"employee_archive",emp.full_name); db.commit()
    return {"ok":True,"status":"archived"}

def parse_import(content:bytes,filename:str):
    rows=[]
    if filename.lower().endswith((".xlsx",".xls")):
        import openpyxl
        wb=openpyxl.load_workbook(io.BytesIO(content),read_only=True,data_only=True)
        ws=wb.active; it=ws.iter_rows(values_only=True); header=[str(h).strip().lower() for h in next(it)]
        for r in it: rows.append({header[i]:(r[i] if i<len(r) else "") for i in range(len(header))})
    else:
        text=content.decode("utf-8-sig",errors="replace")
        for r in csv.DictReader(io.StringIO(text)):
            rows.append({(k or "").strip().lower():(v or "") for k,v in r.items()})
    return rows

@app.post("/api/v1/employees/import/preview")
async def import_preview(file:UploadFile=File(...),user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    if not (file.filename or "").lower().endswith((".csv",".xlsx",".xls")):
        bad("Import file must be CSV or XLSX")
    content=await file.read(MAX_UPLOAD+1)
    if len(content)>MAX_UPLOAD: bad("File is too large")
    if not content.strip(): bad("Import file is empty")
    try: raw=parse_import(content,file.filename or "import.csv")
    except Exception as e: raise HTTPException(400,f"Could not read file: {e}")
    rows,errors,seen_emails=[],[],set()
    existing={ (e.email or "").lower() for e in
               db.query(M.Employee).filter_by(organization_id=user.organization_id).all() }
    for i,r in enumerate(raw,start=2):
        name=str(r.get("full_name") or r.get("name") or "").strip()
        email=str(r.get("email") or "").strip().lower()
        if not name: errors.append({"row":i,"error":"Missing name"}); continue
        if email and "@" not in email: errors.append({"row":i,"error":f"Invalid email: {email}"}); continue
        if email and (email in seen_emails or email in existing):
            errors.append({"row":i,"error":f"Duplicate email (already exists): {email}"}); continue
        if email: seen_emails.add(email)
        rows.append({"full_name":name,"email":email,"department":str(r.get("department") or ""),
                     "designation":str(r.get("designation") or ""),
                     "years_experience":float(r.get("years_experience") or 0) if str(r.get("years_experience") or "").replace(".","").isdigit() else 0,
                     "resume_text":str(r.get("resume_text") or r.get("resume") or "")})
    return {"rows":rows,"errors":errors,"valid_count":len(rows),"error_count":len(errors)}

@app.post("/api/v1/employees/import/confirm")
def import_confirm(body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); created=skipped=0
    rows_in=body.get("rows") if isinstance(body,dict) else None
    if not isinstance(rows_in,list): bad("rows must be a list")
    seen={ (e.email or "").lower() for e in
           db.query(M.Employee).filter_by(organization_id=user.organization_id).all() }
    for r in rows_in:
        if not isinstance(r,dict) or not str(r.get("full_name") or "").strip():
            skipped+=1; continue
        email=str(r.get("email") or "").strip().lower()
        if email and (email in seen or "@" not in email): skipped+=1; continue
        if email: seen.add(email)
        db.add(M.Employee(organization_id=user.organization_id,full_name=str(r["full_name"]).strip(),
            email=email,department=str(r.get("department") or ""),designation=str(r.get("designation") or ""),
            years_experience=num(r.get("years_experience"),"Years of experience",0,minimum=0),
            resume_text=str(r.get("resume_text") or "")[:100000],
            job_role_id=validate_job_role(db,user,r.get("job_role_id")))); created+=1
    audit(db,user,"employee_import",f"{created} employees"); db.commit()
    return {"created":created,"skipped":skipped}


# ------------------------------------------------------------ P2 documents
ALLOWED_EXT={".pdf",".docx",".txt",".csv",".xlsx"}
MAX_UPLOAD=int(os.environ.get("MAX_UPLOAD_MB","10"))*1024*1024

def extract_document_text(content:bytes,filename:str):
    ext=os.path.splitext(filename.lower())[1]
    if ext==".pdf":
        import fitz
        doc=fitz.open(stream=content,filetype="pdf")
        return "\n".join(page.get_text() for page in doc)
    if ext==".docx":
        import docx
        d=docx.Document(io.BytesIO(content))
        return "\n".join(p.text for p in d.paragraphs)
    if ext in (".txt",".csv"):
        return content.decode("utf-8",errors="replace")
    if ext==".xlsx":
        rows=parse_import(content,filename)
        return "\n".join(", ".join(str(v) for v in r.values()) for r in rows)
    raise ValueError("Unsupported file type")

@app.post("/api/v1/documents/upload")
async def upload_document(file:UploadFile=File(...),employee_id:int=Form(...),
                          user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES|{"employee"})
    emp=get_employee_scoped(db,user,employee_id)
    ext=os.path.splitext((file.filename or "").lower())[1]
    if ext not in ALLOWED_EXT: raise HTTPException(400,f"File type {ext} not allowed. Use PDF, DOCX, TXT, CSV or XLSX.")
    content=await file.read(MAX_UPLOAD+1)
    if len(content)>MAX_UPLOAD: raise HTTPException(400,"File is too large")
    if not content: raise HTTPException(400,"File is empty")
    doc=M.Document(organization_id=user.organization_id,employee_id=emp.id,filename=file.filename,
                   mime_type=file.content_type or "",size_bytes=len(content),status="processing")
    db.add(doc); db.flush()
    try:
        text=extract_document_text(content,file.filename or "")
        if not text.strip():
            raise ValueError("No text could be extracted from this file "
                             "(scanned/image documents need OCR, which is not configured)")
        doc.extracted_text=text; doc.chunk_count=len(S.chunk_text(text)); doc.status="awaiting_review"
        if text.strip():
            emp.resume_text=(emp.resume_text+"\n"+text).strip() if emp.resume_text else text
        notify(db,user.organization_id,"Document ready for review",
               f"{file.filename} for {emp.full_name} was processed. Skills can now be extracted.")
    except Exception as e:
        doc.status="failed"; doc.error=str(e)
    audit(db,user,"document_upload",file.filename or ""); db.commit(); db.refresh(doc)
    return {"id":doc.id,"filename":doc.filename,"status":doc.status,"chunk_count":doc.chunk_count,
            "error":doc.error,"ocr":"not_configured_optional_interface"}

@app.get("/api/v1/documents")
def list_documents(employee_id:int=0,user=Depends(current_user),db:Session=Depends(get_db)):
    q=db.query(M.Document).filter_by(organization_id=user.organization_id)
    if employee_id:
        get_employee_scoped(db,user,employee_id); q=q.filter_by(employee_id=employee_id)
    elif user.role=="employee":
        q=q.filter_by(employee_id=user.employee_id or -1)
    elif user.role=="department_manager":
        ids=[e.id for e in org_employees(db,user)]; q=q.filter(M.Document.employee_id.in_(ids or [-1]))
    return [{"id":d.id,"employee_id":d.employee_id,"filename":d.filename,"status":d.status,
             "chunk_count":d.chunk_count,"size_bytes":d.size_bytes,"error":d.error,
             "created_at":d.created_at.isoformat()} for d in q.all()]

@app.post("/api/v1/documents/{doc_id}/process")
def process_document(doc_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    doc=db.get(M.Document,doc_id)
    if not doc or doc.organization_id!=user.organization_id: raise HTTPException(404,"Document not found")
    emp=get_employee_scoped(db,user,doc.employee_id)
    result=do_extract(db,user,emp,doc.extracted_text,"document")
    doc.status="completed"; db.commit()
    return {"document_id":doc.id,"status":doc.status,**result}

# ------------------------------------------------------------ P3 skills/taxonomy
@app.get("/api/v1/skills")
def list_skills(user=Depends(current_user),db:Session=Depends(get_db)):
    return [{"id":s.id,"name":s.name,"category":s.category,"description":s.description,
             "aliases":json.loads(s.aliases_json or "[]"),"active":s.active}
            for s in db.query(M.Skill).filter_by(organization_id=user.organization_id).all()]

@app.post("/api/v1/skills")
def create_skill(body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    name=req_str(body,"name","Skill name")
    if any((x.name or "").lower()==name.lower() for x in
           db.query(M.Skill).filter_by(organization_id=user.organization_id).all()):
        bad(f"A skill named '{name}' already exists")
    aliases=body.get("aliases",[name.lower()])
    if not isinstance(aliases,list) or not all(isinstance(a,str) for a in aliases):
        bad("aliases must be a list of text values")
    sk=M.Skill(organization_id=user.organization_id,name=name,
               category=opt_str(body,"category","General") or "General",
               description=opt_str(body,"description"),
               aliases_json=json.dumps(aliases or [name.lower()]))
    db.add(sk); db.commit(); db.refresh(sk)
    return {"id":sk.id,"name":sk.name,"category":sk.category,"aliases":json.loads(sk.aliases_json)}

@app.patch("/api/v1/skills/{skill_id}")
def patch_skill(skill_id:int,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); sk=db.get(M.Skill,skill_id)
    if not sk or sk.organization_id!=user.organization_id: raise HTTPException(404,"Skill not found")
    if "name" in body:
        new_name=req_str(body,"name","Skill name")
        if any(x.id!=sk.id and (x.name or "").lower()==new_name.lower() for x in
               db.query(M.Skill).filter_by(organization_id=user.organization_id).all()):
            bad(f"A skill named '{new_name}' already exists")
        sk.name=new_name
    for f in ("category","description"):
        if f in body: setattr(sk,f,opt_str(body,f))
    if "active" in body:
        if not isinstance(body["active"],bool): bad("active must be true or false")
        sk.active=body["active"]
    if "aliases" in body:
        if not isinstance(body["aliases"],list) or not all(isinstance(a,str) for a in body["aliases"]):
            bad("aliases must be a list of text values")
        sk.aliases_json=json.dumps(body["aliases"])
    db.commit(); return {"id":sk.id,"name":sk.name,"category":sk.category}

@app.delete("/api/v1/skills/{skill_id}")
def delete_skill(skill_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); sk=db.get(M.Skill,skill_id)
    if not sk or sk.organization_id!=user.organization_id: raise HTTPException(404,"Skill not found")
    in_use=db.query(M.RoleCompetency).filter_by(skill_id=sk.id).count()+db.query(M.EmployeeSkill).filter_by(skill_id=sk.id).count()
    if in_use: bad(f"Skill '{sk.name}' is in use by roles or people and cannot be deleted; edit it instead")
    db.delete(sk); db.commit(); return {"deleted":True,"id":skill_id,"name":sk.name}

@app.get("/api/v1/skill-categories")
def categories(user=Depends(current_user),db:Session=Depends(get_db)):
    names={s.category for s in db.query(M.Skill).filter_by(organization_id=user.organization_id).all()}
    names|={c.name for c in db.query(M.SkillCategory).filter_by(organization_id=user.organization_id).all()}
    return sorted(names)

@app.post("/api/v1/skill-categories")
def create_category(body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    name=req_str(body,"name","Category name")
    existing=db.query(M.SkillCategory).filter_by(organization_id=user.organization_id,name=name).first()
    if existing: return {"id":existing.id,"name":existing.name}
    c=M.SkillCategory(organization_id=user.organization_id,name=name); db.add(c); db.commit()
    return {"id":c.id,"name":c.name}

@app.get("/api/v1/proficiency-levels")
def levels(user=Depends(current_user),db:Session=Depends(get_db)):
    rows=db.query(M.ProficiencyLevel).filter_by(organization_id=user.organization_id).order_by(M.ProficiencyLevel.level).all()
    return [{"level":r.level,"name":r.name,"description":r.description} for r in rows] or \
           [{"level":l,"name":n,"description":d} for l,n,d in S.DEFAULT_LEVELS]

@app.put("/api/v1/proficiency-levels")
def put_levels(body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,ADMIN_ROLES)
    levels_in=body.get("levels") if isinstance(body,dict) else None
    if not isinstance(levels_in,list): bad("levels must be a list")
    parsed=[(level_int(lv.get("level") if isinstance(lv,dict) else None,"Proficiency level"),
             req_str(lv,"name","Level name") if isinstance(lv,dict) else bad("Each level needs a name"),
             opt_str(lv,"description") if isinstance(lv,dict) else "") for lv in levels_in]
    if len({x[0] for x in parsed})!=len(parsed): bad("Duplicate proficiency level")
    for lvl,name,desc in parsed:
        row=db.query(M.ProficiencyLevel).filter_by(organization_id=user.organization_id,level=lvl).first()
        if row: row.name,row.description=name,desc
        else: db.add(M.ProficiencyLevel(organization_id=user.organization_id,level=lvl,
                                        name=name,description=desc))
    db.commit(); return levels(user,db)

def taxonomy_dict(db,org_id):
    tax={}
    for s in db.query(M.Skill).filter_by(organization_id=org_id,active=True).all():
        tax[s.name]=(s.category,json.loads(s.aliases_json or "[]") or [s.name.lower()])
    return tax or S.TAXONOMY

def save_extracted(db,emp,extracted,source):
    skill_ids={s.name:s.id for s in db.query(M.Skill).filter_by(organization_id=emp.organization_id).all()}
    saved=[]
    for s in extracted:
        existing=db.query(M.EmployeeSkill).filter_by(employee_id=emp.id,skill_name=s["skill_name"]).first()
        if existing and existing.verification_status in ("approved","rejected"):
            continue  # HR already decided; re-extraction must not resurrect it
        s={**s,"claimed_level":max(1,min(5,int(s.get("claimed_level") or 3)))}
        if existing:
            existing.claimed_level=s["claimed_level"]; existing.evidence=s["evidence"]
            existing.confidence=s["confidence"]; existing.verification_status="pending_review"
            existing.source=source; row=existing
        else:
            row=M.EmployeeSkill(organization_id=emp.organization_id,employee_id=emp.id,
                skill_id=skill_ids.get(s["skill_name"]),skill_name=s["skill_name"],
                category=s.get("category","General"),claimed_level=s["claimed_level"],
                tier=s.get("tier","mentioned"),evidence=s["evidence"],confidence=s["confidence"],
                verification_status="pending_review",source=source)
            db.add(row)
        db.flush(); saved.append(row)
    db.commit()
    return saved

def skill_out(es):
    return {"id":es.id,"employee_id":es.employee_id,"skill_id":es.skill_id,"skill_name":es.skill_name,
            "category":es.category,"claimed_level":es.claimed_level,"verified_level":es.verified_level,
            "tier":es.tier,"evidence":es.evidence,"confidence":es.confidence,
            "verification_status":es.verification_status,"source":es.source}

def do_extract(db,user,emp,text,source="resume_extraction"):
    text=text or emp.resume_text or ""
    engine="local reader (taxonomy + evidence matching, labelled)"
    extracted=None
    try:
        from .agents import extract_skills_llm
        tax=[{"name":k,"category":v[0],"aliases":v[1]} for k,v in taxonomy_dict(db,emp.organization_id).items()]
        extracted,engine=extract_skills_llm(text,tax)
        if not extracted: extracted=None
    except Exception:
        extracted=None
    if extracted is None:
        extracted=S.extract_local(text,taxonomy_dict(db,emp.organization_id))
        # Label must describe what actually ran: the local reader, whether
        # the LLM is unconfigured, failed, or simply found nothing.
        if os.environ.get("SKILLGAP_MOCK_LLM")=="1":
            engine="local reader (mock LLM found no skills, labelled fallback)"
        elif os.environ.get("GROQ_API_KEY") or os.environ.get("OPENAI_API_KEY") or os.environ.get("GEMINI_API_KEY"):
            engine="local reader (LLM unavailable, labelled fallback)"
        else:
            engine="local reader (no LLM configured, taxonomy + evidence matching)"
    saved=save_extracted(db,emp,extracted,source)
    notify(db,emp.organization_id,"Skills ready for review",
           f"{len(saved)} skills found for {emp.full_name} need your review.")
    audit(db,user,"skill_extraction",f"{emp.full_name}: {len(saved)} skills via {engine}"); db.commit()
    return {"extracted":[skill_out(s) for s in saved],"engine":engine}

@app.post("/api/v1/employees/{emp_id}/extract")
def extract_emp(emp_id:int,body:dict=None,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); emp=get_employee_scoped(db,user,emp_id)
    text=(body or {}).get("text")
    if text is not None and not isinstance(text,str): bad("text must be text")
    if text: emp.resume_text=text[:100000]; db.commit()
    return do_extract(db,user,emp,text[:100000] if text else None)

@app.get("/api/v1/employees/{emp_id}/skills")
def emp_skills(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    emp=get_employee_scoped(db,user,emp_id)
    return [skill_out(es) for es in db.query(M.EmployeeSkill).filter_by(employee_id=emp.id).all()]

@app.post("/api/v1/employees/{emp_id}/skills/{es_id}/review")
def review_skill(emp_id:int,es_id:int,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES|{"department_manager"})
    emp=get_employee_scoped(db,user,emp_id)
    es=db.get(M.EmployeeSkill,es_id)
    if not es or es.employee_id!=emp.id: raise HTTPException(404,"Skill record not found")
    if body.get("action")=="confirm":
        tier=body.get("tier","manager_validated")
        if tier not in ("mentioned","self_reported","manager_validated","assessment_verified"):
            bad("Invalid evidence tier")
        es.verification_status="approved"
        es.verified_level=level_int(body.get("verified_level") or es.claimed_level or 3,
                                    "Verified level")
        es.tier=tier; es.reviewed_by=user.email
    elif body.get("action")=="reject":
        es.verification_status="rejected"; es.verified_level=None; es.reviewed_by=user.email
    else: raise HTTPException(400,"Action must be confirm or reject")
    audit(db,user,"skill_review",f"{emp.full_name} {es.skill_name} {body.get('action')}"); db.commit()
    store_gap(db,emp,trigger="skill_review")
    return skill_out(es)


PLAN_ITEM_FIELDS=("skill_name","phase","title","objective","resource_title",
                  "estimated_duration","difficulty","assignment","completion_criteria",
                  "assessment_criteria","status")
def learning_catalog(db,org_id):
    return [{"title":r.title,"skill_name":r.skill_name,"duration":r.duration,"difficulty":r.difficulty}
            for r in db.query(M.LearningResource).filter_by(organization_id=org_id).all()]
def persist_learning_plan(db,user,emp,items):
    """Save workflow/generated learning items as a draft LearningPlan.
    Idempotent: identical item set returns the existing plan; a different
    set replaces the items of the latest DRAFT plan (approved plans are
    never touched). Returns the plan, or None when there are no items."""
    items=[it for it in (items or []) if it.get("title")]
    if not items: return None
    sig=tuple(sorted((it.get("skill_name",""),it.get("phase",""),it["title"]) for it in items))
    plans=db.query(M.LearningPlan).filter_by(employee_id=emp.id,organization_id=emp.organization_id)\
        .order_by(M.LearningPlan.id.desc()).all()
    for plan in plans:
        existing=tuple(sorted((i.skill_name or "",i.phase or "",i.title or "")
            for i in db.query(M.LearningPlanItem).filter_by(plan_id=plan.id).all()))
        if existing==sig: return plan
    draft=next((pl for pl in plans if pl.status=="draft"),None)
    if draft is None:
        draft=M.LearningPlan(organization_id=emp.organization_id,employee_id=emp.id,status="draft")
        db.add(draft); db.flush()
    else:
        db.query(M.LearningPlanItem).filter_by(plan_id=draft.id).delete(); db.flush()
    catalog={c["skill_name"]:c for c in learning_catalog(db,emp.organization_id)}
    for it in items:
        row={k:(it.get(k) or "") for k in PLAN_ITEM_FIELDS}
        if row["status"] not in ("not_started","in_progress","completed"):
            row["status"]="not_started"
        res=catalog.get(it.get("skill_name",""),{})
        row["resource_title"]=row["resource_title"] or res.get("title","") or it.get("title","")
        row["estimated_duration"]=row["estimated_duration"] or res.get("duration","") or "1-2 weeks"
        row["difficulty"]=row["difficulty"] or res.get("difficulty","") or "Intermediate"
        db.add(M.LearningPlanItem(organization_id=emp.organization_id,plan_id=draft.id,**row))
    audit(db,user,"learning_plan_saved",f"{emp.full_name}: {len(items)} items (plan {draft.id})")
    notify(db,emp.organization_id,"Training plan drafted",
           f"A training plan for {emp.full_name} is ready for approval.")
    db.commit(); db.refresh(draft)
    return draft
def persist_workflow_plan(db,user,emp,result):
    """On workflow completion, persist learning_items; if the workflow
    state lost them (expired checkpoint/fallback), rebuild deterministically
    from the stored gap so a completed run always leaves a real plan."""
    if result.get("status")!="completed": return None
    items=result.get("learning_items")
    if not items:
        items=S.generate_learning_items(compute_gap(db,emp)["items"],learning_catalog(db,emp.organization_id))
        result["learning_items"]=items
    plan=persist_learning_plan(db,user,emp,items)
    if plan: result["learning_plan_id"]=plan.id
    return plan

@app.post("/api/v1/employees/{emp_id}/agent-workflow")
def agent_workflow(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); emp=get_employee_scoped(db,user,emp_id)
    existing=db.query(M.AgentRun).filter_by(organization_id=user.organization_id,employee_id=emp.id,status="awaiting_review").order_by(M.AgentRun.id.desc()).first()
    if existing:
        return {"workflow_id":existing.workflow_id,"status":existing.status,"engine":existing.engine,
                "steps":json.loads(existing.steps_json or "[]"),"already_running":True,
                "message":"A check for this person is already waiting for your review."}
    role=db.get(M.JobRole,emp.job_role_id) if emp.job_role_id else None
    required=role_competencies(db,emp.job_role_id) if role else []
    tax=[{"name":k,"category":v[0],"aliases":v[1]} for k,v in taxonomy_dict(db,emp.organization_id).items()]
    try:
        from .agents import run_skill_workflow
        result=run_skill_workflow(emp.id,emp.resume_text or "",role.name if role else "the role",
                                  required,tax,{"catalog":learning_catalog(db,emp.organization_id)})
    except Exception as e:
        raise HTTPException(500,f"Agent workflow unavailable: {e}")
    if result.get("extracted_skills"):
        save_extracted(db,emp,result["extracted_skills"],"skill_intelligence_agent")
    run=M.AgentRun(organization_id=user.organization_id,workflow_id=result["workflow_id"],
                   employee_id=emp.id,status=result["status"],engine=result.get("engine",""),
                   steps_json=json.dumps(result.get("steps",[])))
    db.add(run); audit(db,user,"agent_workflow",f"{emp.full_name} {result['status']}"); db.commit()
    if result.get("status")=="completed":
        store_gap(db,emp,trigger="agent_workflow"); persist_workflow_plan(db,user,emp,result)
    return result

@app.post("/api/v1/agent-runs/{workflow_id}/resume")
def agent_resume(workflow_id:str,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    run=db.query(M.AgentRun).filter_by(workflow_id=workflow_id,organization_id=user.organization_id).first()
    if not run: raise HTTPException(404,"Workflow not found")
    if run.status=="llm_not_configured":
        raise HTTPException(409,"This workflow never ran because no LLM is configured. "
                                "Configure an LLM key, then start the workflow again.")
    emp=get_employee_scoped(db,user,run.employee_id)
    raw_ids=body.get("approved_skill_ids",[]) if isinstance(body,dict) else []
    if not isinstance(raw_ids,list): bad("approved_skill_ids must be a list")
    approved_ids=set(raw_ids)
    approved_lower={str(a).lower() for a in approved_ids}
    approved_names=[]
    for es in db.query(M.EmployeeSkill).filter_by(employee_id=emp.id,verification_status="pending_review").all():
        if es.id in approved_ids or es.skill_name.lower() in approved_lower:
            es.verification_status="approved"; es.verified_level=es.claimed_level
            es.tier="manager_validated"; es.reviewed_by=user.email; approved_names.append(es.skill_name)
    db.commit()
    try:
        from .agents import resume_skill_workflow
        result=resume_skill_workflow(workflow_id,approved_names)
    except Exception as e:
        result={"workflow_id":workflow_id,"status":"completed","steps":[],
                "gap_items":compute_gap(db,emp)["items"],"engine":f"resume fallback: {e}"}
    if result.get("status")=="needs_manual_review":
        # Paused checkpoint lost (server restart/redeploy) or repeated resume.
        # HR approvals above are already saved in the DB, so finish honestly
        # from stored records: deterministic gap + learning plan below.
        result["status"]="completed"
        result["engine"]=(result.get("engine") or "")+" + stored-records completion (checkpoint expired)"
    run.status=result.get("status","completed"); run.steps_json=json.dumps(result.get("steps",[]))
    audit(db,user,"agent_resume",emp.full_name); db.commit()
    gap=store_gap(db,emp,trigger="agent_workflow")
    if result.get("status")=="completed":
        # DB is the truth (includes previously verified skills the workflow
        # state may not know about) — never report a stale 0.0% alignment.
        result["alignment_score"]=gap["alignment_score"]; result["gap_items"]=gap["items"]
        persist_workflow_plan(db,user,emp,result)
    return result

@app.get("/api/v1/agent-runs")
def agent_runs(employee_id:int=0,user=Depends(current_user),db:Session=Depends(get_db)):
    q=db.query(M.AgentRun).filter_by(organization_id=user.organization_id)
    if employee_id:
        get_employee_scoped(db,user,employee_id); q=q.filter_by(employee_id=employee_id)
    elif user.role=="employee":
        q=q.filter_by(employee_id=user.employee_id or -1)
    elif user.role=="department_manager":
        ids=[e.id for e in org_employees(db,user)]; q=q.filter(M.AgentRun.employee_id.in_(ids or [-1]))
    return [{"id":r.id,"workflow_id":r.workflow_id,"employee_id":r.employee_id,"status":r.status,
             "engine":r.engine,"steps":json.loads(r.steps_json or "[]"),
             "created_at":r.created_at.isoformat()} for r in q.order_by(M.AgentRun.id.desc()).all()]

# ------------------------------------------------------------ P4 job roles
@app.get("/api/v1/job-roles")
def list_roles(user=Depends(current_user),db:Session=Depends(get_db)):
    out=[]
    for r in db.query(M.JobRole).filter_by(organization_id=user.organization_id).all():
        out.append({"id":r.id,"name":r.name,"description":r.description,"version":r.version,
                    "competency_count":db.query(M.RoleCompetency).filter_by(job_role_id=r.id).count()})
    return out

def parse_competencies(body):
    comps=body.get("competencies") if isinstance(body,dict) else None
    if not isinstance(comps,list): bad("competencies must be a list")
    out,seen=[],set()
    for c in comps:
        if not isinstance(c,dict): bad("Each competency must be an object")
        name=req_str(c,"skill_name","Skill name")
        if name.lower() in seen: bad(f"Duplicate competency: {name}")
        seen.add(name.lower())
        weight=num(c.get("weight",1),"Weight",1)
        if weight<=0: bad("Weight must be greater than 0")
        out.append({"skill_name":name,
                    "required_level":level_int(c.get("required_level"),"Required level"),
                    "weight":weight,"mandatory":bool(c.get("mandatory")),
                    "min_level":level_int(c.get("min_level",1),"Minimum level"),
                    "description":opt_str(c,"description")})
    return out

@app.post("/api/v1/job-roles")
def create_role(body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    name=req_str(body,"name","Role name")
    if any((r.name or "").lower()==name.lower() for r in
           db.query(M.JobRole).filter_by(organization_id=user.organization_id).all()):
        bad(f"A job role named '{name}' already exists")
    if body.get("competencies"): parse_competencies(body)  # validate before creating
    role=M.JobRole(organization_id=user.organization_id,name=name,description=opt_str(body,"description"))
    db.add(role); db.commit(); db.refresh(role)
    if body.get("competencies"): put_competencies(role.id,body,user,db)
    return {"id":role.id,"name":role.name,"description":role.description,"version":role.version}

@app.patch("/api/v1/job-roles/{role_id}")
def patch_role(role_id:int,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); role=db.get(M.JobRole,role_id)
    if not role or role.organization_id!=user.organization_id: raise HTTPException(404,"Role not found")
    if "name" in body:
        new_name=req_str(body,"name","Role name")
        if any(r.id!=role.id and (r.name or "").lower()==new_name.lower() for r in
               db.query(M.JobRole).filter_by(organization_id=user.organization_id).all()):
            bad(f"A job role named '{new_name}' already exists")
        role.name=new_name
    if "description" in body: role.description=opt_str(body,"description")
    db.commit(); return {"id":role.id,"name":role.name,"description":role.description,"version":role.version}

@app.post("/api/v1/job-roles/{role_id}/clone")
def clone_role(role_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); src=db.get(M.JobRole,role_id)
    if not src or src.organization_id!=user.organization_id: raise HTTPException(404,"Role not found")
    existing={ (r.name or "").lower() for r in
               db.query(M.JobRole).filter_by(organization_id=user.organization_id).all() }
    copy_name=src.name+" (copy)"; n=2
    while copy_name.lower() in existing:
        copy_name=f"{src.name} (copy {n})"; n+=1
    role=M.JobRole(organization_id=user.organization_id,name=copy_name,description=src.description)
    db.add(role); db.flush()
    for c in db.query(M.RoleCompetency).filter_by(job_role_id=src.id).all():
        db.add(M.RoleCompetency(organization_id=user.organization_id,job_role_id=role.id,skill_id=c.skill_id,
            skill_name=c.skill_name,required_level=c.required_level,weight=c.weight,mandatory=c.mandatory,min_level=c.min_level))
    db.commit(); return {"id":role.id,"name":role.name}

@app.get("/api/v1/job-roles/{role_id}/competencies")
def get_competencies(role_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    role=db.get(M.JobRole,role_id)
    if not role or role.organization_id!=user.organization_id: raise HTTPException(404,"Role not found")
    return role_competencies(db,role_id)

@app.put("/api/v1/job-roles/{role_id}/competencies")
def put_competencies(role_id:int,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); role=db.get(M.JobRole,role_id)
    if not role or role.organization_id!=user.organization_id: raise HTTPException(404,"Role not found")
    comps=parse_competencies(body)  # validate fully BEFORE touching stored rows
    db.add(M.RoleVersion(organization_id=user.organization_id,job_role_id=role.id,version=role.version,
                         snapshot_json=json.dumps(role_competencies(db,role.id)),changed_by=user.email))
    db.query(M.RoleCompetency).filter_by(job_role_id=role.id).delete()
    skill_ids={s.name:s.id for s in db.query(M.Skill).filter_by(organization_id=user.organization_id).all()}
    for c in comps:
        db.add(M.RoleCompetency(organization_id=user.organization_id,job_role_id=role.id,
            skill_id=skill_ids.get(c["skill_name"]),skill_name=c["skill_name"],
            required_level=c["required_level"],weight=c["weight"],
            mandatory=c["mandatory"],min_level=c["min_level"],
            description=c["description"]))
    role.version+=1; audit(db,user,"framework_update",role.name); db.commit()
    # continuous monitoring: recalc affected employees
    for emp in db.query(M.Employee).filter_by(job_role_id=role.id,organization_id=user.organization_id).all():
        store_gap(db,emp,trigger="framework_change")
    notify(db,user.organization_id,"Role requirements updated",
           f"{role.name} requirements changed; skill gaps were recalculated.")
    db.commit()
    return role_competencies(db,role.id)

@app.get("/api/v1/job-roles/{role_id}/versions")
def role_versions(role_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    role=db.get(M.JobRole,role_id)
    if not role or role.organization_id!=user.organization_id: raise HTTPException(404,"Role not found")
    return [{"version":v.version,"changed_by":v.changed_by,"created_at":v.created_at.isoformat(),
             "competencies":json.loads(v.snapshot_json or "[]")}
            for v in db.query(M.RoleVersion).filter_by(job_role_id=role_id,organization_id=user.organization_id).all()]

@app.get("/api/v1/role-templates")
def role_templates(user=Depends(current_user)):
    return [{"key":k,"name":v["name"],"description":v["description"],
             "competencies":[{"skill_name":c[0],"required_level":c[1],"weight":c[2],"mandatory":c[3],"min_level":c[4]}
                             for c in v["competencies"]]} for k,v in S.ROLE_TEMPLATES.items()]

@app.post("/api/v1/role-templates/{key}/apply")
def apply_template(key:str,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES); tpl=S.ROLE_TEMPLATES.get(key)
    if not tpl: raise HTTPException(404,"Template not found")
    existing=db.query(M.JobRole).filter_by(organization_id=user.organization_id,name=tpl["name"]).first()
    if existing: return {"id":existing.id,"name":existing.name,"note":"already exists"}
    role=M.JobRole(organization_id=user.organization_id,name=tpl["name"],description=tpl["description"])
    db.add(role); db.flush()
    skill_ids={s.name:s.id for s in db.query(M.Skill).filter_by(organization_id=user.organization_id).all()}
    for sname,lvl,weight,mand,minlvl in tpl["competencies"]:
        db.add(M.RoleCompetency(organization_id=user.organization_id,job_role_id=role.id,
            skill_id=skill_ids.get(sname),skill_name=sname,required_level=lvl,weight=weight,
            mandatory=mand,min_level=minlvl))
    db.commit(); return {"id":role.id,"name":role.name}

# ------------------------------------------------------------ P5 gap + dashboard
@app.get("/api/v1/employees/{emp_id}/gap-analysis")
def gap_get(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    return compute_gap(db,get_employee_scoped(db,user,emp_id))

@app.post("/api/v1/employees/{emp_id}/gap-analysis")
def gap_run(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES|{"department_manager"})
    emp=get_employee_scoped(db,user,emp_id)
    gap=store_gap(db,emp,trigger="manual")
    notify(db,user.organization_id,"Skill gap analysis complete",
           f"{emp.full_name}: {gap['alignment_score']}% aligned with {gap['role_name']}.")
    db.commit(); return gap

@app.get("/api/v1/employees/{emp_id}/gap-history")
def gap_history(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    emp=get_employee_scoped(db,user,emp_id)
    return [{"id":g.id,"alignment_score":g.alignment_score,"trigger":g.trigger,
             "created_at":g.created_at.isoformat()}
            for g in db.query(M.GapAnalysis).filter_by(employee_id=emp.id).order_by(M.GapAnalysis.id.desc()).all()]

def org_employees(db,user):
    rows=db.query(M.Employee).filter_by(organization_id=user.organization_id,status="active").all()
    if user.role=="department_manager":
        rows=[e for e in rows if user.department and e.department==user.department]
    if user.role=="employee": rows=[e for e in rows if e.id==user.employee_id]
    return rows

@app.get("/api/v1/dashboard/overview")
def dashboard(user=Depends(current_user),db:Session=Depends(get_db)):
    emps=org_employees(db,user); gaps=[compute_gap(db,e) for e in emps]
    total=len(emps)
    crit,crit_total={},{}
    for g in gaps:
        for i in g["items"]:
            # Denominator = people whose role actually requires the skill,
            # not the whole company.
            crit_total[i["skill_name"]]=crit_total.get(i["skill_name"],0)+1
            if i["state"] in ("confirmed_gap","insufficient_evidence"):
                crit[i["skill_name"]]=crit.get(i["skill_name"],0)+1
    dept,dept_scored={},{}
    for e,g in zip(emps,gaps):
        dept.setdefault(e.department,0); dept[e.department]+=1
        if g["items"]: dept_scored.setdefault(e.department,[]).append(g["alignment_score"])
    scored=[g["alignment_score"] for g in gaps if g["items"]]
    return {"total_employees":total,
            "ready_count":sum(1 for g in gaps if g["traffic_light"]=="ready"),
            "pending_reviews":sum(g["pending_reviews"] for g in gaps),
            # Average over people who have a role to score against;
            # no-role people are unknown, not 0% or 100%.
            "avg_alignment":round(sum(scored)/len(scored),1) if scored else 0,
            "scored_employees":len(scored),
            "critical_gaps":[{"skill_name":k,"employees_affected":v,"total":crit_total[k]}
                             for k,v in sorted(crit.items(),key=lambda x:-x[1])[:6]],
            "needs_assessment":[{"id":e.id,"full_name":e.full_name,
                                 "reason":"Some required skills have no information yet"}
                                for e,g in zip(emps,gaps) if g["summary"]["insufficient_evidence"]>0],
            "department_readiness":[{"department":d,"employees":count,
                                     "avg_alignment":round(sum(dept_scored[d])/len(dept_scored[d]),1)
                                                     if dept_scored.get(d) else 0}
                                    for d,count in dept.items()],
            # Audit activity is HR/admin information, not shown to
            # employees or department managers via the overview.
            "recent_activity":[{"label":f"{a.actor}: {a.action} {a.detail}","created_at":a.created_at.isoformat()}
                               for a in db.query(M.AuditLog).filter_by(organization_id=user.organization_id)
                               .order_by(M.AuditLog.id.desc()).limit(8).all()]
                              if user.role in HR_ROLES else []}

@app.get("/api/v1/dashboard/skill-gaps")
def dashboard_gaps(user=Depends(current_user),db:Session=Depends(get_db)):
    emps=org_employees(db,user); heat={}; dist=defaultdict(int)
    for e in emps:
        g=compute_gap(db,e)
        for i in g["items"]:
            key=(i["skill_name"],e.department); h=heat.setdefault(key,{"met":0,"total":0})
            h["total"]+=1
            if i["state"]=="no_gap": h["met"]+=1
        verified,_=employee_skill_maps(db,e.id)
        for lvl in verified.values():
            if isinstance(lvl,int) and 1<=lvl<=5: dist[lvl]+=1
    return {"heatmap":[{"skill_name":k[0],"department":k[1],"met":v["met"],"total":v["total"],
                        "pct":round(100*v["met"]/v["total"]) if v["total"] else 0}
                       for k,v in sorted(heat.items())],
            "distribution":[{"level":l,"level_name":S.LEVEL_NAMES[l],"count":dist.get(l,0)} for l in range(1,6)]}

@app.get("/api/v1/dashboard/trends")
def dashboard_trends(user=Depends(current_user),db:Session=Depends(get_db)):
    visible={e.id for e in org_employees(db,user)}
    rows=[r for r in db.query(M.GapAnalysis).filter_by(organization_id=user.organization_id)
          .order_by(M.GapAnalysis.id).all() if r.employee_id in visible]
    by_day=defaultdict(list)
    for r in rows: by_day[r.created_at.date().isoformat()].append(r.alignment_score)
    return {"points":[{"date":d,"avg_alignment":round(sum(v)/len(v),1)} for d,v in sorted(by_day.items())]}

# ------------------------------------------------------------ P6 learning
@app.get("/api/v1/learning-resources")
def list_resources(user=Depends(current_user),db:Session=Depends(get_db)):
    return [{"id":r.id,"title":r.title,"skill_name":r.skill_name,"type":r.type,
             "duration":r.duration,"difficulty":r.difficulty,"url":r.url}
            for r in db.query(M.LearningResource).filter_by(organization_id=user.organization_id).all()]

@app.post("/api/v1/learning-resources")
def create_resource(body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    r=M.LearningResource(organization_id=user.organization_id,title=req_str(body,"title","Title"),
        skill_name=opt_str(body,"skill_name"),type=opt_str(body,"type","internal_module") or "internal_module",
        duration=opt_str(body,"duration"),difficulty=opt_str(body,"difficulty","Intermediate") or "Intermediate",
        url=opt_str(body,"url"))
    db.add(r); db.commit(); db.refresh(r)
    return {"id":r.id,"title":r.title,"skill_name":r.skill_name}

def plan_out(db,plan):
    items=db.query(M.LearningPlanItem).filter_by(plan_id=plan.id).all()
    return {"id":plan.id,"employee_id":plan.employee_id,"status":plan.status,
            "approved_by":plan.approved_by,"created_at":plan.created_at.isoformat(),
            "items":[{"id":i.id,"skill_name":i.skill_name,"phase":i.phase,"title":i.title,
                      "objective":i.objective,"resource_title":i.resource_title,
                      "estimated_duration":i.estimated_duration,"difficulty":i.difficulty,
                      "assignment":i.assignment,"completion_criteria":i.completion_criteria,
                      "assessment_criteria":i.assessment_criteria,"status":i.status} for i in items]}

@app.get("/api/v1/employees/{emp_id}/learning-plans")
def emp_plans(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    emp=get_employee_scoped(db,user,emp_id)
    return [plan_out(db,p) for p in db.query(M.LearningPlan)
            .filter_by(employee_id=emp.id).order_by(M.LearningPlan.id.desc()).all()]

@app.post("/api/v1/employees/{emp_id}/learning-plans/generate")
def generate_plan(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES|{"department_manager"})
    emp=get_employee_scoped(db,user,emp_id)
    gap=compute_gap(db,emp)
    catalog=learning_catalog(db,user.organization_id)
    items=None; engine="learning strategy (catalog-constrained)"
    try:
        from .agents import generate_learning_items
        items=generate_learning_items(gap["items"],catalog)
    except Exception:
        items=None
    if not items:
        items=S.generate_learning_items(gap["items"],catalog)
    plan=persist_learning_plan(db,user,emp,items)
    if plan is None: raise HTTPException(422,"No learning items could be generated — check the person's role and gaps first")
    audit(db,user,"learning_plan_generate",f"{emp.full_name}: {len(items)} items"); db.commit()
    out=plan_out(db,plan); out["engine"]=engine; return out

@app.post("/api/v1/learning-plans/{plan_id}/approve")
def approve_plan(plan_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES|{"department_manager"})
    plan=db.get(M.LearningPlan,plan_id)
    if not plan or plan.organization_id!=user.organization_id: raise HTTPException(404,"Plan not found")
    get_employee_scoped(db,user,plan.employee_id)
    plan.status="approved"; plan.approved_by=user.email
    emp=db.get(M.Employee,plan.employee_id)
    notify(db,user.organization_id,"Training plan approved",
           f"{emp.full_name if emp else 'Employee'} can now start their training plan.",
           role_target="employee",employee_id=plan.employee_id)
    audit(db,user,"learning_plan_approve",str(plan_id)); db.commit()
    return plan_out(db,plan)

@app.patch("/api/v1/learning-plans/{plan_id}")
def patch_plan(plan_id:int,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES|{"department_manager"})
    plan=db.get(M.LearningPlan,plan_id)
    if not plan or plan.organization_id!=user.organization_id: raise HTTPException(404,"Plan not found")
    get_employee_scoped(db,user,plan.employee_id)
    if "status" in body:
        if body["status"] not in ("draft","approved","rejected","completed"):
            bad("status must be draft, approved, rejected or completed")
        plan.status=body["status"]
    db.commit(); return plan_out(db,plan)

@app.patch("/api/v1/learning-plan-items/{item_id}")
def patch_item(item_id:int,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    item=db.get(M.LearningPlanItem,item_id)
    if not item or item.organization_id!=user.organization_id: raise HTTPException(404,"Item not found")
    plan=db.get(M.LearningPlan,item.plan_id)
    if user.role=="employee" and plan and user.employee_id!=plan.employee_id:
        raise HTTPException(403,"Not your training plan")
    if user.role=="department_manager" and plan:
        get_employee_scoped(db,user,plan.employee_id)
    if "status" in body and body["status"] not in ("not_started","in_progress","completed"):
        bad("status must be not_started, in_progress or completed")
    if body.get("status") in ("not_started","in_progress","completed"):
        item.status=body["status"]
        if item.status=="completed":
            emp=db.get(M.Employee,plan.employee_id) if plan else None
            if emp:
                store_gap(db,emp,trigger="learning_milestone")
                notify(db,user.organization_id,"Training milestone completed",
                       f"{emp.full_name} completed: {item.title}")
    db.commit(); return {"id":item.id,"status":item.status}

# ------------------------------------------------------------ P8 assessments
@app.get("/api/v1/assessments")
def list_assessments(user=Depends(current_user),db:Session=Depends(get_db)):
    return [{"id":a.id,"title":a.title,"skill_name":a.skill_name,"level":a.level,"version":a.version,
             "question_count":db.query(M.AssessmentQuestion).filter_by(assessment_id=a.id).count()}
            for a in db.query(M.Assessment).filter_by(organization_id=user.organization_id).all()]

@app.post("/api/v1/assessments")
def create_assessment(body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    questions=body.get("questions",[])
    if not isinstance(questions,list): bad("questions must be a list")
    parsed_q=[]
    for q in questions:
        if not isinstance(q,dict): bad("Each question must be an object")
        qtype=q.get("type","mcq")
        if qtype not in ("mcq","scenario"): bad("Question type must be mcq or scenario")
        options=q.get("options",[])
        if not isinstance(options,list) or not all(isinstance(o,str) for o in options):
            bad("options must be a list of text values")
        correct=q.get("correct_index")
        if qtype=="mcq":
            if len(options)<2: bad("Multiple-choice questions need at least 2 options")
            try: correct=int(correct)
            except (TypeError,ValueError): bad("Multiple-choice questions need a correct answer")
            if correct<0 or correct>=len(options): bad("Correct answer is outside the options")
        else:
            correct=None
        parsed_q.append((qtype,req_str(q,"prompt","Question"),options,correct,opt_str(q,"rubric")))
    a=M.Assessment(organization_id=user.organization_id,title=req_str(body,"title","Title"),
                   skill_name=opt_str(body,"skill_name"),
                   level=level_int(body.get("level",3),"Assessment level"))
    db.add(a); db.flush()
    for qtype,prompt,options,correct,rubric in parsed_q:
        db.add(M.AssessmentQuestion(organization_id=user.organization_id,assessment_id=a.id,
            type=qtype,prompt=prompt,options_json=json.dumps(options),
            correct_index=correct,rubric=rubric))
    audit(db,user,"assessment_create",a.title); db.commit()
    return {"id":a.id,"title":a.title,"skill_name":a.skill_name,"level":a.level}

@app.post("/api/v1/assessments/{assessment_id}/assign")
def assign_assessment(assessment_id:int,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES|{"department_manager"})
    a=db.get(M.Assessment,assessment_id)
    if not a or a.organization_id!=user.organization_id: raise HTTPException(404,"Assessment not found")
    try: emp_id=int(body.get("employee_id"))
    except (TypeError,ValueError): bad("employee_id is required")
    emp=get_employee_scoped(db,user,emp_id)
    existing=db.query(M.AssessmentAttempt).filter_by(
        assessment_id=a.id,employee_id=emp.id,status="assigned").first()
    if existing:  # double-click/retry: same open attempt, no duplicates
        return {"attempt_id":existing.id,"status":existing.status,"note":"already assigned"}
    attempt=M.AssessmentAttempt(organization_id=user.organization_id,assessment_id=a.id,
                                employee_id=emp.id,status="assigned")
    db.add(attempt); notify(db,user.organization_id,"Assessment assigned",
                            f"{emp.full_name} was assigned: {a.title}",
                            role_target="employee",employee_id=emp.id)
    db.commit(); db.refresh(attempt)
    return {"attempt_id":attempt.id,"status":attempt.status}

@app.get("/api/v1/assessment-attempts/{attempt_id}")
def get_attempt(attempt_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    attempt=db.get(M.AssessmentAttempt,attempt_id)
    if not attempt or attempt.organization_id!=user.organization_id: raise HTTPException(404,"Attempt not found")
    if user.role=="employee" and user.employee_id!=attempt.employee_id:
        raise HTTPException(403,"Not your assessment")
    if user.role=="department_manager":
        get_employee_scoped(db,user,attempt.employee_id)
    a=db.get(M.Assessment,attempt.assessment_id)
    if not a: raise HTTPException(404,"Assessment not found")
    qs=db.query(M.AssessmentQuestion).filter_by(assessment_id=a.id).all()
    return {"id":attempt.id,"title":a.title,"skill_name":a.skill_name,"status":attempt.status,
            "score":attempt.score,"feedback":attempt.feedback,
            "questions":[{"id":q.id,"type":q.type,"prompt":q.prompt,
                          "options":json.loads(q.options_json or "[]")} for q in qs]}

@app.post("/api/v1/assessment-attempts/{attempt_id}/submit")
def submit_attempt(attempt_id:int,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    attempt=db.get(M.AssessmentAttempt,attempt_id)
    if not attempt or attempt.organization_id!=user.organization_id: raise HTTPException(404,"Attempt not found")
    if user.role=="employee" and user.employee_id!=attempt.employee_id:
        raise HTTPException(403,"Not your assessment")
    if user.role=="department_manager":
        get_employee_scoped(db,user,attempt.employee_id)
    if attempt.status!="assigned":
        raise HTTPException(409,"This assessment has already been submitted")
    a=db.get(M.Assessment,attempt.assessment_id)
    if not a: raise HTTPException(404,"Assessment not found")
    qs=db.query(M.AssessmentQuestion).filter_by(assessment_id=a.id).all()
    raw_answers=body.get("answers") if isinstance(body,dict) else None
    if raw_answers is not None and not isinstance(raw_answers,dict):
        bad("answers must be an object")
    answers={str(k):v for k,v in (raw_answers or {}).items()}
    objective=[q for q in qs if q.type=="mcq" and q.correct_index is not None]
    subjective=[q for q in qs if q.type!="mcq"]
    correct=sum(1 for q in objective if str(answers.get(str(q.id)))==str(q.correct_index))
    score=round(100*correct/len(objective),1) if objective else None
    attempt.answers_json=json.dumps(answers); attempt.score=score
    attempt.submitted_at=datetime.now(timezone.utc)
    needs_review=bool(subjective)
    attempt.status="needs_human_review" if needs_review else "scored"
    attempt.feedback=(f"You scored {score}% on the objective questions." if score is not None else "") + \
        (" Written answers are with a reviewer." if needs_review else "")
    emp=db.get(M.Employee,attempt.employee_id)
    # assessment evidence updates profile when objective score is strong
    if emp and score is not None and score>=60:
        level=max(1,min(5,a.level if score>=80 else a.level-1))
        es=db.query(M.EmployeeSkill).filter_by(employee_id=emp.id,skill_name=a.skill_name).first()
        if not es:
            es=M.EmployeeSkill(organization_id=user.organization_id,employee_id=emp.id,
                               skill_name=a.skill_name,category="Assessed",source="assessment")
            db.add(es)
        es.verified_level=max(es.verified_level or 0,level); es.claimed_level=es.verified_level
        es.tier="assessment_verified"; es.verification_status="approved"
        es.evidence=f"Assessment '{a.title}' scored {score}%"; es.confidence=0.95
    db.commit()
    gap=None
    if emp:
        gap=store_gap(db,emp,trigger="assessment_completed")
        notify(db,user.organization_id,"Assessment completed",
               f"{emp.full_name} completed {a.title}" + (f" ({score}%)" if score is not None else "") +
               ". Skill gaps were recalculated.")
        db.commit()
    return {"score":score,"needs_human_review":needs_review,"feedback":attempt.feedback,
            "status":attempt.status,"alignment_score":gap["alignment_score"] if gap else None}

@app.get("/api/v1/employees/{emp_id}/assessments")
def emp_assessments(emp_id:int,user=Depends(current_user),db:Session=Depends(get_db)):
    emp=get_employee_scoped(db,user,emp_id)
    out=[]
    for at in db.query(M.AssessmentAttempt).filter_by(employee_id=emp.id).all():
        a=db.get(M.Assessment,at.assessment_id)
        out.append({"attempt_id":at.id,"title":a.title if a else "","skill_name":a.skill_name if a else "",
                    "status":at.status,"score":at.score,"feedback":at.feedback})
    return out

# ------------------------------------------------------------ P9 notifications/reports/audit
def notification_visible(user,n):
    if n.user_id is not None: return n.user_id==user.id
    if n.role_target==user.role: return True
    # HR-targeted notices are visible to the HR/admin family only.
    return n.role_target=="hr_manager" and user.role in HR_ROLES

@app.get("/api/v1/notifications")
def notifications(user=Depends(current_user),db:Session=Depends(get_db)):
    rows=db.query(M.Notification).filter_by(organization_id=user.organization_id)\
        .order_by(M.Notification.id.desc()).all()
    rows=[n for n in rows if notification_visible(user,n)][:50]
    return [{"id":n.id,"title":n.title,"body":n.body,"is_read":n.is_read,
             "created_at":n.created_at.isoformat()} for n in rows]

@app.post("/api/v1/notifications/{nid}/read")
def read_notification(nid:int,user=Depends(current_user),db:Session=Depends(get_db)):
    n=db.get(M.Notification,nid)
    if not n or n.organization_id!=user.organization_id or not notification_visible(user,n):
        raise HTTPException(404,"Not found")
    n.is_read=True; db.commit(); return {"ok":True}

@app.get("/api/v1/audit-logs")
def audit_logs(user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,ADMIN_ROLES|{"hr_manager"})
    return [{"actor":a.actor,"action":a.action,"detail":a.detail,"created_at":a.created_at.isoformat()}
            for a in db.query(M.AuditLog).filter_by(organization_id=user.organization_id)
            .order_by(M.AuditLog.id.desc()).limit(100).all()]

def report_rows(db,user,rtype,employee_id=0,department=""):
    emps=org_employees(db,user)
    if department: emps=[e for e in emps if e.department==department]
    if rtype=="employee":
        if employee_id:
            emps=[e for e in emps if e.id==employee_id]
            if not emps: raise HTTPException(404,"Employee not found")
        else:
            emps=emps[:1]
        rows=[["Employee","Role","Skill","Required","Confirmed","Gap","Status","Explanation"]]
        for e in emps:
            g=compute_gap(db,e)
            for i in g["items"]:
                rows.append([e.full_name,g["role_name"],i["skill_name"],i["required_level"],
                             i["verified_level"] or "unknown",i["gap"],i["state"],i["explanation"]])
            plans=db.query(M.LearningPlan).filter_by(employee_id=e.id).all()
            if plans:
                rows.append([])
                rows.append(["Training plan","Plan status","Skill","Phase","Step","Progress"])
                for pl in plans:
                    for it in db.query(M.LearningPlanItem).filter_by(plan_id=pl.id).all():
                        rows.append([e.full_name,pl.status,it.skill_name,it.phase,it.title,it.status])
        return f"Employee skill report",rows
    if rtype in ("department","role"):
        # Aggregate by the named grouping (previously byte-identical to org).
        groups={}
        for e in emps:
            g=compute_gap(db,e)
            key=e.department if rtype=="department" else (g["role_name"] or "No role assigned")
            grp=groups.setdefault(key,{"employees":0,"scored":[],"ready":0,"small_gaps":0,
                                       "needs_training":0,"unknown":0,"pending":0})
            grp["employees"]+=1; grp["pending"]+=g["pending_reviews"]
            grp[g["traffic_light"]]=grp.get(g["traffic_light"],0)+1
            if g["items"]: grp["scored"].append(g["alignment_score"])
        label="Department" if rtype=="department" else "Role"
        rows=[[label,"Employees","Avg alignment % (scored)","Ready","Small gaps",
               "Needs training","Unknown","Pending reviews"]]
        for key in sorted(groups):
            grp=groups[key]
            rows.append([key,grp["employees"],
                         round(sum(grp["scored"])/len(grp["scored"]),1) if grp["scored"] else "unknown",
                         grp["ready"],grp["small_gaps"],grp["needs_training"],
                         grp["unknown"],grp["pending"]])
        return f"{rtype.title()} workforce report",rows
    if rtype=="org":
        rows=[["Employee","Department","Role","Alignment %","Status","Pending reviews"]]
        for e in emps:
            g=compute_gap(db,e)
            rows.append([e.full_name,e.department,g["role_name"],g["alignment_score"],
                         g["traffic_light"],g["pending_reviews"]])
        return "Org workforce report",rows
    if rtype=="learning":
        rows=[["Employee","Plan status","Skill","Phase","Step","Progress"]]
        for e in emps:
            for p in db.query(M.LearningPlan).filter_by(employee_id=e.id).all():
                for it in db.query(M.LearningPlanItem).filter_by(plan_id=p.id).all():
                    rows.append([e.full_name,p.status,it.skill_name,it.phase,it.title,it.status])
        return "Learning progress report",rows
    if rtype=="assessment":
        rows=[["Employee","Assessment","Skill","Status","Score"]]
        for e in emps:
            for at in db.query(M.AssessmentAttempt).filter_by(employee_id=e.id).all():
                a=db.get(M.Assessment,at.assessment_id)
                rows.append([e.full_name,a.title if a else "",a.skill_name if a else "",at.status,at.score])
        return "Assessment history report",rows
    raise HTTPException(404,"Unknown report type")

@app.get("/api/v1/reports/{rtype}")
def report(rtype:str,format:str="csv",employee_id:int=0,department:str="",
           user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES|{"department_manager"})
    if format not in ("csv","pdf"): bad("format must be csv or pdf")
    title,rows=report_rows(db,user,rtype,employee_id,department)
    stamp=datetime.now(timezone.utc).strftime("%Y-%m-%d")
    footer=f"Generated {stamp} from stored SkillGap AI records. Claimed skills are not confirmed proficiency; missing information means unknown, not lacking."
    if format=="pdf":
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.units import mm
        from reportlab.pdfgen import canvas
        buf=io.BytesIO(); c=canvas.Canvas(buf,pagesize=A4)
        y=280*mm; c.setFont("Helvetica-Bold",15); c.drawString(15*mm,y,f"SkillGap AI — {title}"); y-=8*mm
        c.setFont("Helvetica",8); c.drawString(15*mm,y,footer[:150]); y-=8*mm
        for row in rows:  # all rows, paginated — no silent 60-row truncation
            if y<15*mm: c.showPage(); y=280*mm
            c.setFont("Helvetica-Bold" if row is rows[0] else "Helvetica",8)
            c.drawString(15*mm,y," | ".join(str(x)[:28] for x in row)[:170]); y-=5*mm
        c.save()
        return Response(buf.getvalue(),media_type="application/pdf",
            headers={"Content-Disposition":f"attachment; filename=skillgap-{rtype}-report.pdf"})
    buf=io.StringIO(); w=csv.writer(buf); w.writerow([title]); w.writerow([footer])
    w.writerows([[csv_safe(x) for x in row] for row in rows])
    return PlainTextResponse(buf.getvalue(),media_type="text/csv",
        headers={"Content-Disposition":f"attachment; filename=skillgap-{rtype}-report.csv"})

# ------------------------------------------------------------ P7 integrations (MCP)
@app.get("/api/v1/integrations")
def integrations(user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    try:
        from .mcp_client import INTEGRATIONS, integration_status
        return [integration_status(name) for name in INTEGRATIONS]
    except Exception as e:
        return [{"name":"mcp","label":"MCP integrations","status":"not_configured",
                 "env_vars":[],"tools":[],"detail":str(e)}]

@app.get("/api/v1/integrations/executions")
def integration_executions(user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    return [{"integration":x.integration,"tool":x.tool,"status":x.status,"detail":x.detail,
             "actor":x.actor,"created_at":x.created_at.isoformat()}
            for x in db.query(M.McpExecution).filter_by(organization_id=user.organization_id)
            .order_by(M.McpExecution.id.desc()).limit(50).all()]

@app.post("/api/v1/integrations/{name}/test")
def integration_test(name:str,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    try:
        from .mcp_client import INTEGRATIONS, integration_status, list_tools_live_sync
        if name not in INTEGRATIONS and name.replace("-","_") not in INTEGRATIONS:
            return {"ok":False,"detail":f"unknown integration: {name}"}
        status=integration_status(name)
        tools=list_tools_live_sync(name)
        return {"ok":True,"status":status["status"],"tools_discovered":[t["name"] for t in tools],
                "detail":"MCP server responded to tool discovery." +
                         ("" if status["status"]=="connected" else " Credentials not configured yet.")}
    except Exception as e:
        return {"ok":False,"detail":str(e)}

@app.post("/api/v1/integrations/{name}/tools/{tool}/call")
def integration_call(name:str,tool:str,body:dict,user=Depends(current_user),db:Session=Depends(get_db)):
    require(user,HR_ROLES)
    try:
        from .mcp_client import call_tool_sync
        args=body.get("arguments",{}) if isinstance(body,dict) else {}
        result=call_tool_sync(name,tool,args if isinstance(args,dict) else {})
    except Exception as e:
        result={"ok":False,"error":str(e)}
    db.add(M.McpExecution(organization_id=user.organization_id,integration=name,tool=tool,
        status="ok" if result.get("ok") else "error",detail=json.dumps(result)[:500],actor=user.email))
    audit(db,user,"mcp_tool_call",f"{name}.{tool}"); db.commit()
    return result

# ------------------------------------------------------------ static frontend
FRONTEND_DIST=os.environ.get("FRONTEND_DIST",
    os.path.join(os.path.dirname(__file__),"..","..","frontend","dist"))
if os.path.isdir(FRONTEND_DIST):
    app.mount("/assets",StaticFiles(directory=os.path.join(FRONTEND_DIST,"assets")),name="assets") \
        if os.path.isdir(os.path.join(FRONTEND_DIST,"assets")) else None
    @app.get("/{path:path}")
    def spa(path:str):
        if path.startswith("api/"):
            return Response(json.dumps({"detail":"Not found"}),status_code=404,
                            media_type="application/json")
        index=os.path.join(FRONTEND_DIST,"index.html")
        return FileResponse(index) if os.path.exists(index) else PlainTextResponse("SkillGap AI API",200)
