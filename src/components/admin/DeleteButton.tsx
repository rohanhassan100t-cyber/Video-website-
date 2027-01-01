"use client";
import { useRef,useState } from "react";
import ConfirmModal from "@/components/admin/ConfirmModal";
export default function DeleteButton() {
 const [open,setOpen]=useState(false);
 const submitRef=useRef<HTMLButtonElement>(null);
 return <><button type="button" onClick={()=>setOpen(true)} className="grid size-8 place-items-center rounded-full border border-rose-400/20 bg-rose-500/[.06] text-rose-300 transition hover:bg-rose-500/15" aria-label="Delete anime" title="Delete">×</button><button ref={submitRef} type="submit" className="hidden" tabIndex={-1} aria-hidden="true"/><ConfirmModal open={open} title="Delete this anime?" description="This action cannot be undone. Related database constraints may also affect linked records." confirmLabel="Delete permanently" danger onCancel={()=>setOpen(false)} onConfirm={()=>{setOpen(false);submitRef.current?.form?.requestSubmit();}}/></>;
}