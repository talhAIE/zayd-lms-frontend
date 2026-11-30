import { useRef, useState } from 'react';
import { ClipboardList, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { STEP_ENROLLMENT_MESSAGE_AR, STEP_ENROLLMENT_MESSAGE_EN } from './enrollmentPreview';

export function StepEnrollmentCard() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <article className="flex min-w-0 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-sm" aria-label="STEP enrollment required card">
      <button ref={trigger} type="button" onClick={() => setOpen(true)} aria-label="STEP — enrollment required"
        aria-haspopup="dialog" aria-expanded={open}
        className="flex w-full cursor-pointer flex-col text-left hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600">
        <span className="relative flex h-[168px] w-full items-center justify-center bg-slate-200">
          <ClipboardList className="h-16 w-16 text-slate-500" aria-hidden="true" />
          <LockKeyhole className="absolute bottom-4 right-4 h-5 w-5 text-slate-600" aria-hidden="true" />
        </span>
        <span className="flex w-full grow flex-col gap-4 p-5 text-slate-600">
          <span className="text-[11px] font-bold uppercase tracking-wide">STEP</span>
          <span className="text-lg font-bold">STEP</span>
          <span className="text-sm">Grammar, Listening and Reading</span>
          <span className="mt-auto flex min-h-11 items-center justify-center rounded-full bg-slate-200 px-4 py-2 text-sm font-semibold">Enrollment required</span>
        </span>
      </button>
    </article>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-lg"
        onCloseAutoFocus={event => {event.preventDefault(); trigger.current?.focus();}}>
        <DialogTitle>STEP enrollment</DialogTitle>
        <DialogDescription asChild>
          <div className="space-y-4 text-sm leading-7 text-slate-700">
            <p lang="en" dir="ltr">{STEP_ENROLLMENT_MESSAGE_EN}</p>
            <p lang="ar" dir="rtl">{STEP_ENROLLMENT_MESSAGE_AR.slice(0, -10)}<bdi dir="ltr">0530531170</bdi></p>
          </div>
        </DialogDescription>
        <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Close / إغلاق</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
