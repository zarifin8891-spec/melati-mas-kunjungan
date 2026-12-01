(() => {
 'use strict';
 function normalize(value){
  const raw=String(value??'').trim(),digits=raw.replace(/\D/g,'');
  if(digits.startsWith('0'))return '62'+digits.slice(1);
  // Historical Indonesian mobile numbers were imported without the leading 0.
  // An explicit international + prefix is always respected.
  if(!raw.startsWith('+')&&/^8\d{8,12}$/.test(digits))return '62'+digits;
  return digits;
 }
 function candidates(value){
  const number=normalize(value);
  return [...new Set([number,...(/^628\d{8,12}$/.test(number)?[number.slice(2)]:[])])].filter(Boolean);
 }
 window.mmrPhone={normalize,candidates};
})();
