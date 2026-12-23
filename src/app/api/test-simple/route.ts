import { NextResponse } from "next/server"

// Simple test endpoint to isolate the issue
export async function PUT(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response(null, { status: 404 })
  console.log("[TEST] Simple endpoint called")
  
  try {
    // Just return a simple response first
    return NextResponse.json({ 
      success: true, 
      message: "Simple test works",
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("[TEST] Simple test failed", error)
    return NextResponse.json({ 
      error: "SIMPLE_TEST_FAILED", 
      message: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 })
  }
}

// Test environment variables
export async function PATCH(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response(null, { status: 404 })
  console.log("[TEST] Environment check called")
  
  try {
    const env = {
      AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET ? "SET" : "MISSING",
      GROQ_API_KEY: process.env.GROQ_API_KEY ? "SET" : "MISSING",
      AWS_S3_BUCKET: process.env.AWS_S3_BUCKET ? "SET" : "MISSING",
      NODE_ENV: process.env.NODE_ENV
    }
    
    console.log("[TEST] Environment check:", env)
    
    return NextResponse.json({ 
      success: true, 
      env,
      message: "Environment check completed"
    })
  } catch (error) {
    console.error("[TEST] Environment check failed", error)
    return NextResponse.json({ 
      error: "ENV_CHECK_FAILED", 
      message: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 })
  }
}
