export function readinessLabel(value:string){
 const labels:Record<string,string>={weak:'Needs practice',unknown:'Not assessed yet',ready:'Ready to practise',locked:'Finish foundations first'};
 return labels[value]??value;
}
export function learningLabel(status:string,assignment:string){
 if(assignment==='active')return 'Current task';
 if(assignment==='excluded')return 'Assessment only';
 const labels:Record<string,string>={not_started:'Not started',in_progress:'In progress',proficient:'Diagnostic strength',mastered:'Mastered',teacher_placed:'Teacher placement',queued:'Up next',blocked:'Finish foundations first',completed:'Completed',bypassed:'Already covered'};
 return labels[assignment]??labels[status]??status;
}
export function diagnosticEndReason(reason:string|null|undefined){
 const labels:Record<string,string>={maximum:'You completed all 50 questions.',stable:'Enough answers were collected to estimate your starting level.',deadline:'The time limit ended. Your accepted answers have been saved.',exhausted:'All available assessment questions were used.'};
 return labels[reason??'']??'Your answers have been saved.';
}
