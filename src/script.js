(async()=>{
  if(!window.ethers){
    const st = document.getElementById('status');
    if(st) st.innerText = 'Please add ethers.js (CDN) in HTML or CodePen settings.';
    return;
  }

  const connectBtn = document.getElementById('connectBtn');
  const abiInput = document.getElementById('abiInput');
  const bytecodeInput = document.getElementById('bytecodeInput');
  const ctorInput = document.getElementById('ctorInput');
  const estimateBtn = document.getElementById('estimateBtn');
  const deployBtn = document.getElementById('deployBtn');
  const status = document.getElementById('status');
  const result = document.getElementById('result');

  let provider, signer, userAddress;

  const zenChainNetwork = {
    chainId: '0x20A8', // 8408 in hex
    chainName: 'ZenChain Testnet',
    nativeCurrency: { name: 'ZenChain Token', symbol: 'ZTC', decimals: 18 },
    rpcUrls: ['https://zenchain-testnet.api.onfinality.io/public'],
    blockExplorerUrls: ['https://explorer.zenchain.io/']
  };

  async function switchOrAddNetwork() {
    if(!window.ethereum) throw new Error('MetaMask not found');
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: zenChainNetwork.chainId }]
      });
    } catch(switchError) {
      if(switchError.code === 4902){
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [zenChainNetwork]
        });
      } else { throw switchError; }
    }
  }

  async function connectWallet(){
    try{
      await switchOrAddNetwork();
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      provider = new ethers.BrowserProvider(window.ethereum);
      signer = await provider.getSigner();
      userAddress = await signer.getAddress();
      status.innerText = 'Connected: ' + userAddress;
      connectBtn.innerText = 'Wallet Connected';
    }catch(e){ 
      status.innerText = 'Connect error: ' + (e.message || e); 
    }
  }
  connectBtn.onclick = connectWallet;

  function parseJSONSafe(value){
    if(!value || value.trim()==='') return null;
    try{ return JSON.parse(value); }catch(e){ throw new Error('Invalid JSON'); }
  }

  async function estimateDeployment(){
    status.innerText = 'Estimating...';
    try{
      if(!signer) await connectWallet();
      const abi = parseJSONSafe(abiInput.value) || [];
      const bytecode = (bytecodeInput.value||'').trim();
      if(!bytecode || !bytecode.startsWith('0x')) throw new Error('Missing or invalid bytecode');
      const ctorArgs = parseJSONSafe(ctorInput.value) || [];

      const factory = new ethers.ContractFactory(abi, bytecode, signer);
      const unsignedTx = await factory.getDeployTransaction(...ctorArgs);
      const estimated = await provider.estimateGas(unsignedTx);
      status.innerText = 'Estimated gas: ' + estimated.toString();
      return { factory, estimated };
    }catch(e){ status.innerText = 'Estimate error: ' + (e.message||e); throw e; }
  }

  estimateBtn.onclick = async ()=>{ try{ await estimateDeployment(); }catch(e){} };

  deployBtn.onclick = async ()=>{
    try{
      const { factory } = await estimateDeployment();
      const ctorArgs = parseJSONSafe(ctorInput.value) || [];
      status.innerText = 'Confirm transaction in wallet...';
      const contract = await factory.deploy(...ctorArgs);
      status.innerHTML = `Tx sent: ${contract.deployTransaction?.hash} — waiting confirmation...`;
      await contract.wait();
      status.innerHTML = `Deployed at: ${contract.target || contract.address}`;
      result.innerText = `Address: ${contract.target || contract.address}\nTx: ${contract.deployTransaction?.hash}`;
    }catch(e){
      status.innerText = 'Deploy error: ' + (e.message || e);
    }
  };
})();
