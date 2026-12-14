// test-backend.js
// Run in your VS Code terminal: node test-backend.js

const BACKEND_URL = 'https://insightiq-backend-36li.onrender.com';
const FRONTEND_ORIGIN = 'https://insight-iq-lac.vercel.app';

async function runDiagnostics() {
    console.log('==================================================');
    console.log('🔍 INSIGHTIQ BACKEND LIVE DIAGNOSTICS');
    console.log('==================================================\n');

    // TEST 1: Health Check
    console.log('📌 [TEST 1] GET /api/v1/health');
    try {
        const res = await fetch(`${BACKEND_URL}/api/v1/health`);
        console.log(`Status: ${res.status} ${res.statusText}`);
        console.log(`Body: ${await res.text()}`);
    } catch (err) {
        console.error(`❌ Health check failed: ${err.message}`);
    }

    // TEST 2: Preflight OPTIONS Check
    console.log('\n📌 [TEST 2] OPTIONS /api/v1/auth/login (Preflight Simulation)');
    try {
        const res = await fetch(`${BACKEND_URL}/api/v1/auth/login`, {
            method: 'OPTIONS',
            headers: {
                'Origin': FRONTEND_ORIGIN,
                'Access-Control-Request-Method': 'POST',
                'Access-Control-Request-Headers': 'content-type'
            }
        });

        console.log(`Status: ${res.status} ${res.statusText}`);
        console.log('Headers:');
        res.headers.forEach((val, key) => {
            console.log(`  ${key}: ${val}`);
        });

        const allowOrigin = res.headers.get('access-control-allow-origin');
        if (allowOrigin === FRONTEND_ORIGIN || allowOrigin === '*') {
            console.log('\n✅ PREFLIGHT SUCCESS: CORS header present and matching!');
        } else {
            console.log(`\n❌ PREFLIGHT FAILED: 'Access-Control-Allow-Origin' header is missing or mismatch (${allowOrigin})`);
        }
    } catch (err) {
        console.error(`❌ Preflight check failed: ${err.message}`);
    }

    // TEST 3: Direct POST Request
    console.log('\n📌 [TEST 3] POST /api/v1/auth/login (Direct Payload Test)');
    try {
        const res = await fetch(`${BACKEND_URL}/api/v1/auth/login`, {
            method: 'POST',
            headers: {
                'Origin': FRONTEND_ORIGIN,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email: 'admin@insightiq.com', password: 'test_password' })
        });

        console.log(`Status: ${res.status} ${res.statusText}`);
        console.log(`Body: ${await res.text()}`);
    } catch (err) {
        console.error(`❌ POST request failed: ${err.message}`);
    }

    console.log('\n==================================================');
}

runDiagnostics();