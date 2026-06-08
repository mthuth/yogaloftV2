import { loadEnvFile } from "./config/env.js";
import { createApp } from "./server.js";

loadEnvFile();

const port = Number(process.env.PORT || 3000);
const app = createApp();

app.listen(port, () => {
  console.log(`Yoga Loft chatbot listening on port ${port}`);
});
