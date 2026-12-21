import {NextResponse} from "next/server"
export const dynamic="force-dynamic"
// Scheduled ingestion must be re-enabled only after schema, ownership and idempotent writes are verified.
export async function GET(){return NextResponse.json({error:"INGESTION_NOT_ENABLED"},{status:503})}
