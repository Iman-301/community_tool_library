import 'dotenv/config';
import app from './app';
import { config } from './utils/config';

app.listen(config.port, () => {
  console.log(`Tool Library backend running on http://localhost:${config.port}`);
});
