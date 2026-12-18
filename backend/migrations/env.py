import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__),".."))
from alembic import context
from sqlalchemy import create_engine
from app.models import Base, DATABASE_URL
config = context.config
def run():
    engine = create_engine(os.environ.get("DATABASE_URL", DATABASE_URL))
    with engine.connect() as conn:
        context.configure(connection=conn, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
run()
