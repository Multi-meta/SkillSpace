require('dotenv').config();

const app = require('./src/app');
const connectDB = require('./src/config/db');

const port = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    app.listen(port, () => {
      console.log(`SkillSpace API listening on port ${port}`);
    });
  } catch (error) {
    console.error(`Database connection failed: ${error.message}`);
    process.exit(1);
  }
}

startServer();
