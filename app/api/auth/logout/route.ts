import { NextResponse } from "next/server";
import { clearAuthCookie } from "@/lib/auth";
import { getRequestOrigin } from "@/lib/urls";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/login", getRequestOrigin(request)));
  clearAuthCookie(response);
  return response;
}
