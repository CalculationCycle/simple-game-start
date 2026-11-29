// Gör om spelets namn till den nyckel som används i molnet och i webbläsarens lagring.
// "Jans spel 2: Orcher" blir "jans-spel-2-orcher".
export function nyckel(namn) {
  return namn.toLowerCase()
    .replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/é/g, 'e')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
