/* Module manifest — the hub and the shell's "Modules" link read this.
   Honest status: only modules that actually exist are 'available'. */
(function(){
  AurumKit.modules = [
    { id:'investment', path:'investment/index.html', nameKey:'mod_investment', status:'available' },
    { id:'admin',      path:'admin/index.html',      nameKey:'mod_admin',      status:'planned' },
    { id:'trading',    path:'trading/index.html',    nameKey:'mod_trading',    status:'planned' },
    { id:'web3',       path:'web3/index.html',       nameKey:'mod_web3',       status:'planned' }
  ];
})();
