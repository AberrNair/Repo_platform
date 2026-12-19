const initSqlJs = require("sql.js");
const fs = require("fs");
initSqlJs().then(SQL => {
  const db = new SQL.Database(fs.readFileSync("repotoken.db"));
  const res = db.exec("SELECT token_id, owner_did, custodian_did, status FROM collateral_tokens ORDER BY token_id");
  console.log(JSON.stringify(res[0].values, null, 2));
});

