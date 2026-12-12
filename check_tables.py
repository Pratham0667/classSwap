
from sqlalchemy import text
from backend.app.database import engine

try:
    with engine.connect() as connection:
        result = connection.execute(
            text("""
                SELECT tablename
                FROM pg_tables
                WHERE schemaname = 'public'
                ORDER BY tablename
            """)
        )

        print("Supabase tables:")
        for row in result:
            print("-", row[0])

except Exception as error:
    print("Database error:", error)
