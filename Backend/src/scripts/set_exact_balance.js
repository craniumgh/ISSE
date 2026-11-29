import db from '../config/db.js';

async function setExactBalance() {
  const phoneNumber = '9302394128';
  const targetBalance = 20000.00;

  const [client] = await db.query("SELECT * FROM tbl_clients WHERE phoneNumber = ?", [phoneNumber]);
  const clientId = client._id;

  // Reset wallet balance to 20,000
  await db.query("UPDATE tbl_client_wallets SET balance = ? WHERE userId = ?", [targetBalance, clientId]);
  await db.query("UPDATE tbl_clients SET wallet = ? WHERE _id = ?", [targetBalance, clientId]);

  const [wallet] = await db.query("SELECT * FROM tbl_client_wallets WHERE userId = ?", [clientId]);
  const [updatedClient] = await db.query("SELECT _id, userId, firstName, lastName, phoneNumber, wallet FROM tbl_clients WHERE _id = ?", [clientId]);

  console.log("Client Wallet Updated:");
  console.log(`User: ${updatedClient.firstName} ${updatedClient.lastName} (${updatedClient.phoneNumber})`);
  console.log(`Wallet Balance (tbl_client_wallets): ₹${wallet.balance}`);
  console.log(`Wallet Balance (tbl_clients): ₹${updatedClient.wallet}`);

  process.exit(0);
}

setExactBalance().catch(console.error);
