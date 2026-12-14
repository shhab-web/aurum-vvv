/* Status pills. Map any backend status string to a visual kind in one place. */
(function(){
  const K = AurumKit;
  const MAP = {
    success:['completed','active','success','paid','verified','approved','settled','filled','healthy','passed'],
    warning:['pending','trialing','review','processing','partial','at_risk','warning','in_review'],
    danger:['failed','rejected','overdue','breached','suspended','cancelled','canceled','blocked','failed_payment'],
    info:['info','new','draft','scheduled','open']
  };
  K.statusKind = s => { s = String(s).toLowerCase(); for(const k in MAP) if(MAP[k].includes(s)) return k; return 'neutral'; };
  /* K.pill('completed', 'Completed')  ->  <span class="ak-pill success">Completed</span> */
  K.pill = (status, label, kind) => `<span class="ak-pill ${kind || K.statusKind(status)}">${K.esc(label)}</span>`;
})();
