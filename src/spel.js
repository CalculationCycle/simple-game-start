// Det enda stället där spelets namn står. Byt det här när du startar ett nytt spel.
export const NAMN = 'Mitt spel';

// Används som förled för allt som sparas i webbläsaren, så att olika spel inte krockar.
export const NYCKEL = NAMN.toLowerCase().replace(/[^a-z0-9]+/g, '-');
