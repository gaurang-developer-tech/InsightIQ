const axios = require('axios');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');

async function test() {
  const filePath = '../Global_Superstore(CSV).csv';
  const formData = new FormData();
  formData.append('file', fs.createReadStream(filePath), path.basename(filePath));

  try {
    const response = await axios.post(
      `http://localhost:8000/process-csv`,
      formData,
      { headers: { ...formData.getHeaders() }, maxBodyLength: Infinity, maxContentLength: Infinity }
    );
    console.log("Success:", Object.keys(response.data));
  } catch (error) {
    console.error("Error:", error.message);
    if (error.response) {
      console.error("Response data:", error.response.data);
    }
  }
}
test();
