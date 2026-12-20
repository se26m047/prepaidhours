import { rebuildDatabase } from "./database";
import { TEST_DATABASE_URL, WORKERS } from "./test-env";

// Einmal vor allen Tests: Schema neu aufbauen, eine eigene Datenbank je Testprozess
export default () => rebuildDatabase(TEST_DATABASE_URL, WORKERS);
