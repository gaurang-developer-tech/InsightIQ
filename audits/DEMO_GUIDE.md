# InsightIQ — Demonstration Guide

**Purpose:** This document provides the exact copy, scripts, and framing required to present InsightIQ effectively on resumes, LinkedIn, and in live technical interviews.

## 1. Resume Description (Bullet Points)
* **InsightIQ: AI-Powered Decision Intelligence Platform (React, Node.js, Python, PostgreSQL)**
  * Architected a decoupled microservices platform utilizing Node.js for high-concurrency API routing and Python (FastAPI/Pandas) for heavy machine learning execution, preventing event loop blocking.
  * Developed a predictive "What-If" scenario simulator allowing executives to adjust price elasticity and enterprise CapEx, processing complex multidimensional variance analysis in real-time.
  * Engineered an automated Executive Storytelling pipeline utilizing Natural Language Generation (NLG) to synthesize millions of rows of raw data into plain-English strategic recommendations.
  * Configured full CI/CD deployment pipelines utilizing Vercel, Render, and Prisma ORM, hardening the backend with rate-limiting and HTTP security headers.

## 2. LinkedIn Project Description
🚀 **Just launched InsightIQ v1.0!** 
I built InsightIQ because traditional BI dashboards are broken. Executives don't want to look at 50 charts; they want to know *what decision to make next.* 

InsightIQ is an Enterprise Decision Intelligence System. It ingests raw data, runs a predictive model tournament (Prophet, Random Forest) to forecast trends, and automatically generates plain-English strategic recommendations.

**Tech Stack:** React, TailwindCSS, Node.js, Express, Python, FastAPI, Pandas, PostgreSQL.
Check out the architectural breakdown on my GitHub: [Link]

## 3. GitHub Repository Topics
`react` `nodejs` `python` `fastapi` `machine-learning` `data-engineering` `business-intelligence` `decision-support-system` `postgresql` `prisma`

## 4. Elevator Pitch (30 Seconds)
"InsightIQ is a Decision Intelligence platform I built to bridge the gap between raw data and executive strategy. Unlike standard dashboards like Tableau that just show you what happened yesterday, InsightIQ uses Python-driven machine learning to tell you *why* it happened, forecasts what will happen next, and generates actionable, evidence-based recommendations on what you should do about it. It's built on a decoupled microservices architecture using React, Node, and FastAPI."

## 5. Technical Presentation (5-Minute Script Outline)
1. **The Problem:** "Standard dashboards are too passive. They require humans to find the insights."
2. **The Solution:** "I built InsightIQ to automate the analysis layer."
3. **The Architecture:** "I decoupled the stack. Node.js handles the Auth, I/O, and Prisma database connections. But I didn't want heavy Pandas calculations blocking the Node event loop. So I spun up a stateless Python FastAPI service."
4. **The Intelligence:** "Show how the Python service takes the data, runs a model tournament, and returns JSON payloads containing NLG (Natural Language) recommendations."
5. **The UI:** "Show the Action Center and Scenario Simulator, proving that the end user interacts with business strategy, not just raw data."
