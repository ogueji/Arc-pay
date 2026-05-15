import { useState } from "react";
import { ethers } from "ethers";
import "./App.css";

var ARC_CHAIN_ID = 5042002;
var ARC_CHAIN_HEX = "0x" + ARC_CHAIN_ID.toString(16);
var ARC_RPC = "https://rpc.testnet.arc.network";
var USDC_ADDRESS = "0x3600000000000000000000000000000000000000";
var EXPLORER = "https://testnet.arcscan.app";

var USDC_ABI = [
  "function transfer(address to, uint256 amount) returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
];

function shorten(addr) {
  if (!addr) return "";
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

async function switchToArc() {
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: ARC_CHAIN_HEX }],
    });
  } catch (err) {
    if (err.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: ARC_CHAIN_HEX,
            chainName: "Arc Testnet",
            nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
            rpcUrls: [ARC_RPC],
            blockExplorerUrls: [EXPLORER],
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

function CreateView() {
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  function generate() {
    if (!to || !amount) return;
    var params = new URLSearchParams({ to: to, amount: amount });
    if (memo) params.set("memo", memo);
    var url = window.location.origin + window.location.pathname + "?" + params.toString();
    setLink(url);
  }

  function copy() {
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(function () {
      setCopied(false);
    }, 2000);
  }

  return (
    <div className="view create-view">
      <div className="badge">Arc Testnet - USDC Native</div>
      <h1>
        Create a<br />
        <span className="accent">Pay Link</span>
      </h1>
      <p className="subtitle">
        Generate a shareable payment link. Anyone with it can pay you in USDC
        on Arc. One click, sub-second settlement, no ETH needed.
      </p>

      <div className="form">
        <div className="field">
          <label>Your wallet address</label>
          <input
            type="text"
            placeholder="0x..."
            value={to}
            onChange={function (e) { setTo(e.target.value); }}
          />
        </div>
        <div className="field">
          <label>Amount (USDC)</label>
          <input
            type="number"
            placeholder="0.00"
            min="0"
            value={amount}
            onChange={function (e) { setAmount(e.target.value); }}
          />
        </div>
        <div className="field">
          <label>Memo (optional)</label>
          <input
            type="text"
            placeholder="e.g. Invoice 042 - Content Writing"
            value={memo}
            onChange={function (e) { setMemo(e.target.value); }}
          />
        </div>
        <button
          className="btn-primary"
          onClick={generate}
          disabled={!to || !amount}
        >
          Generate Pay Link
        </button>
      </div>

      {link && (
        <div className="link-box">
          <div className="link-label">Your pay link is ready</div>
          <div className="link-text">{link}</div>
          <button className="btn-copy" onClick={copy}>
            {copied ? "Copied!" : "Copy Link"}
          </button>
        </div>
      )}
    </div>
  );
}

function PayView(props) {
  var to = props.to;
  var amount = props.amount;
  var memo = props.memo;

  const [wallet, setWallet] = useState(null);
  const [status, setStatus] = useState("idle");
  const [txHash, setTxHash] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function connect() {
    if (!window.ethereum) {
      alert("MetaMask not found. Please install it from metamask.io");
      return;
    }
    setStatus("connecting");
    setErrorMsg("");
    try {
      await switchToArc();
      var provider = new ethers.BrowserProvider(window.ethereum);
      var accounts = await provider.send("eth_requestAccounts", []);
      setWallet(accounts[0]);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setErrorMsg("Wallet connection failed. " + (err.message || ""));
    }
  }

  async function pay() {
    setStatus("paying");
    setErrorMsg("");
    try {
      await switchToArc();
      var provider = new ethers.BrowserProvider(window.ethereum);
      var signer = await provider.getSigner();
      var usdc = new ethers.Contract(USDC_ADDRESS, USDC_ABI, signer);
      var decimals = await usdc.decimals();
      var parsed = ethers.parseUnits(amount.toString(), decimals);
      var tx = await usdc.transfer(to, parsed);
      await tx.wait();
      setTxHash(tx.hash);
      setStatus("success");
    } catch (err) {
      setStatus("error");
      var msg = err.reason || err.message || "Transaction failed.";
      setErrorMsg(msg.slice(0, 160));
    }
  }

  if (status === "success") {
    return (
      <div className="view pay-view">
        <div className="success-icon">OK</div>
        <h1>
          Payment <span className="accent">Sent</span>
        </h1>
        <p className="subtitle">
          Settled on Arc in under a second. The recipient already has their USDC.
        </p>
        <div className="receipt">
          <div className="receipt-row">
            <span>To</span>
            <span>{shorten(to)}</span>
          </div>
          <div className="receipt-row">
            <span>Amount</span>
            <span>{amount} USDC</span>
          </div>
          {memo ? (
            <div className="receipt-row">
              <span>Memo</span>
              <span>{memo}</span>
            </div>
          ) : null}
          <div className="receipt-row">
            <span>Network</span>
            <span>Arc Testnet</span>
          </div>
          <div className="receipt-row">
            <span>Tx Hash</span>
            <span>{shorten(txHash)}</span>
          </div>
        </div>
        <a
          className="btn-primary"
          href={EXPLORER + "/tx/" + txHash}
          target="_blank"
          rel="noreferrer"
        >
          View on Arc Explorer
        </a>
      </div>
    );
  }

  return (
    <div className="view pay-view">
      <div className="badge">Payment Request - Arc Testnet</div>
      <h1>
        You received<br />
        <span className="accent">a Pay Link</span>
      </h1>

      <div className="invoice-card">
        <div className="amount-display">
          {amount} <span>USDC</span>
        </div>
        {memo ? <div className="memo-text">{memo}</div> : null}
        <div className="invoice-row">
          <span>To</span>
          <span className="mono">{shorten(to)}</span>
        </div>
        <div className="invoice-row">
          <span>Network</span>
          <span>Arc Testnet</span>
        </div>
        <div className="invoice-row">
          <span>Gas</span>
          <span>USDC - no ETH needed</span>
        </div>
        <div className="invoice-row">
          <span>Settlement</span>
          <span>Sub-second</span>
        </div>
      </div>

      {!wallet ? (
        <button
          className="btn-primary"
          onClick={connect}
          disabled={status === "connecting"}
        >
          {status === "connecting" ? "Connecting..." : "Connect Wallet to Pay"}
        </button>
      ) : (
        <div className="pay-section">
          <div className="wallet-pill">Connected: {shorten(wallet)}</div>
          <button
            className="btn-primary"
            onClick={pay}
            disabled={status === "paying"}
          >
            {status === "paying" ? "Sending..." : "Pay " + amount + " USDC"}
          </button>
        </div>
      )}

      {status === "error" ? (
        <div className="error-msg">{errorMsg}</div>
      ) : null}
    </div>
  );
}

export default function App() {
  var params = new URLSearchParams(window.location.search);
  var to = params.get("to");
  var amount = params.get("amount");
  var memo = params.get("memo") || "";
  var isPayView = to && amount;

  return (
    <div className="app">
      <nav className="nav">
        <div className="nav-logo">
          Arc<span className="accent">Pay</span>
        </div>
        <div className="nav-tag">Built on Arc - USDC Native</div>
      </nav>
      <main>
        {isPayView ? (
          <PayView to={to} amount={amount} memo={memo} />
        ) : (
          <CreateView />
        )}
      </main>
      <footer>
        <span>ArcPay - Arc Testnet - Powered by Circle USDC</span>
      </footer>
    </div>
  );
}
