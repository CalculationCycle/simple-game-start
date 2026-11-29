// Det enda stället där spelets namn står. Byt det här när du startar ett nytt spel.
import { nyckel } from './nyckel.js';

export const NAMN = 'Mitt spel';

// Spelets nyckel: så heter spelet i molnet (kolumnen "spel"), och den är förled för allt som
// sparas i webbläsaren. Flera spel kan dela samma Supabase-projekt utan att blandas ihop.
export const NYCKEL = nyckel(NAMN);
