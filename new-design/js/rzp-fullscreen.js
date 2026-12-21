/* new-design only: while Razorpay is open, hide our own booking popup so it is not a popup inside a popup.
   Wraps window.Razorpay; payment logic and options are passed through unchanged. */
(function () {
  var Orig = window.Razorpay;
  if (!Orig || Orig.__ggWrapped) return;
  function show() { document.body.classList.remove('rzp-open'); }
  function Wrapped(opts) {
    opts = opts || {};
    opts.modal = opts.modal || {};
    var onDismiss = opts.modal.ondismiss;
    opts.modal.ondismiss = function () { show(); if (onDismiss) return onDismiss.apply(this, arguments); };
    var onDone = opts.handler;
    opts.handler = function () { show(); if (onDone) return onDone.apply(this, arguments); };
    var inst = new Orig(opts);
    var open = inst.open;
    inst.open = function () { document.body.classList.add('rzp-open'); return open.apply(inst, arguments); };
    return inst;
  }
  Wrapped.prototype = Orig.prototype;
  Wrapped.__ggWrapped = true;
  for (var k in Orig) if (Object.prototype.hasOwnProperty.call(Orig, k)) Wrapped[k] = Orig[k];
  window.Razorpay = Wrapped;
})();
