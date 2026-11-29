import db from '../config/db.js';
import { creditClientWallet, getOrCreateClientWallet } from '../utils/customerWalletService.js';

async function creditWallet() {
  const phoneNumber = '9302394128';
  const amountToCredit = 100000.00;

  console.log(`Searching for client with phone: ${phoneNumber}...`);

  const clients = await db.query(
    "SELECT * FROM tbl_clients WHERE phoneNumber = ?",
    [phoneNumber]
  );

  if (!clients || clients.length === 0) {
    console.error(`Client with phone ${phoneNumber} not found!`);
    process.exit(1);
  }

  const client = clients[0];
  const clientId = client._id;
  const clientCode = client.userId; // e.g. C0001
  console.log(`Found Client:`, {
    _id: clientId,
    userId: clientCode,
    name: `${client.firstName || ''} ${client.lastName || ''}`.trim(),
    phoneNumber: client.phoneNumber,
    currentClientTableWallet: client.wallet,
  });

  // Ensure wallet exists for clientId (primary key in tbl_clients)
  const walletBefore = await getOrCreateClientWallet(clientId, db);
  console.log(`Wallet Table Current Balance: ₹${walletBefore.balance}`);

  const currentBalance = Number(walletBefore.balance || 0);

  const idempotencyKey = `manual_topup_${clientId}_${Date.now()}`;

  const result = await creditClientWallet({
    userId: clientId,
    amount: amountToCredit,
    sourceType: 'admin_manual_credit',
    description: `Admin manual wallet credit of ₹${amountToCredit}`,
    idempotencyKey,
    metadata: {
      creditedBy: 'Admin',
      phone: phoneNumber,
      creditedAt: new Date().toISOString(),
    },
  }, db);

  // Also update tbl_clients wallet column for legacy consistency
  await db.query(
    "UPDATE tbl_clients SET wallet = ? WHERE _id = ?",
    [result.balanceAfter, clientId]
  );

  // Also check if any wallet was created with clientCode (e.g. C0001) and sync if needed
  if (clientCode && clientCode !== clientId) {
    try {
      const codeWallet = await db.query("SELECT * FROM tbl_client_wallets WHERE userId = ?", [clientCode]);
      if (codeWallet?.length) {
        await db.query("UPDATE tbl_client_wallets SET balance = ? WHERE userId = ?", [result.balanceAfter, clientCode]);
      }
    } catch (e) {
      // ignore
    }
  }

  // Verify final values
  const [finalWallet] = await db.query("SELECT * FROM tbl_client_wallets WHERE userId = ?", [clientId]);
  const [finalClient] = await db.query("SELECT _id, userId, firstName, lastName, phoneNumber, wallet FROM tbl_clients WHERE _id = ?", [clientId]);
  const transactions = await db.query("SELECT * FROM tbl_client_wallet_transactions WHERE userId = ? ORDER BY created_at DESC LIMIT 3", [clientId]);

  console.log("\n==========================================");
  console.log("SUCCESSFULLY CREDITED CLIENT WALLET!");
  console.log("==========================================");
  console.log(`Client Name: ${finalClient.firstName} ${finalClient.lastName}`);
  console.log(`Client Phone: ${finalClient.phoneNumber}`);
  console.log(`Client ID: ${finalClient._id} (${finalClient.userId})`);
  console.log(`Previous Balance: ₹${currentBalance.toFixed(2)}`);
  console.log(`Credited Amount: ₹${amountToCredit.toFixed(2)}`);
  console.log(`New Balance: ₹${Number(finalWallet.balance).toFixed(2)}`);
  console.log(`tbl_clients.wallet: ₹${finalClient.wallet}`);
  console.log(`Transaction ID: ${result._id}`);
  console.log("Recent Transactions:", transactions);
  console.log("==========================================\n");

  process.exit(0);
}

creditWallet().catch((err) => {
  console.error("Error crediting wallet:", err);
  process.exit(1);
});
