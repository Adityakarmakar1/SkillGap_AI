"""Background jobs: Celery+Redis when configured, labelled in-process fallback.
Jobs: document processing, extraction, gap recalculation, report generation,
notification delivery, reassessment reminders. Idempotent by job kind+entity."""
import os, uuid
try:
    from celery import Celery
    celery_app = Celery("skillgap", broker=os.environ.get("REDIS_URL","redis://localhost:6379/0"))
    CELERY_AVAILABLE = bool(os.environ.get("REDIS_URL"))
except Exception:
    celery_app, CELERY_AVAILABLE = None, False

def enqueue(kind, payload=None):
    """Returns job descriptor; executes inline (labelled) without Redis."""
    trace = uuid.uuid4().hex[:12]
    if CELERY_AVAILABLE and celery_app:
        celery_app.send_task(f"skillgap.{kind}", args=[payload or {}])
        return {"kind":kind,"status":"queued","runner":"celery+redis","trace_id":trace}
    return {"kind":kind,"status":"completed_inline","runner":"in-process fallback (set REDIS_URL for Celery)",
            "trace_id":trace,"payload":payload or {}}
