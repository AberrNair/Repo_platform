const initSqlJs = require("sql.js");
const fs = require("fs");

initSqlJs().then(SQL => {
  const buf = fs.readFileSync("fsvlab.db");
  const db = new SQL.Database(buf);

  db.run("UPDATE members SET borrowing_limit = 5000000000 WHERE did = 'did:fsv:HDFC-001'");
  db.run("UPDATE members SET borrowing_limit = 5000000000 WHERE did = 'did:fsv:AXISB-002'");
  db.run("UPDATE members SET borrowing_limit = 3000000000 WHERE did = 'did:fsv:BAJFIN-003'");

  fs.writeFileSync("fsvlab.db", Buffer.from(db.export()));
  console.log("Borrowing limits fixed.");

  const check = db.exec("SELECT did, entity_name, borrowing_limit FROM members");
  console.log(JSON.stringify(check, null, 2));
});
