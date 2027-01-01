import Link from "next/link";
import { Film, Plus, Search, UploadCloud, Pencil, Tv2 } from "lucide-react";
import { deleteAnime, importAnime, saveAnime } from "@/actions/admin";
import DeleteButton from "@/components/admin/DeleteButton";
import DataTable from "@/components/admin/DataTable";
import PageHeader from "@/components/admin/PageHeader";
import FilterBar from "@/components/admin/FilterBar";
import { requireAdmin } from "@/lib/auth";

const input = "w-full min-w-0 rounded-xl border border-white/[.09] bg-[#101010] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition placeholder:text-neutral-600 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/10";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-bold text-[#071323] transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200";
const secondary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2 text-sm font-semibold text-neutral-300 transition hover:border-white/20 hover:bg-white/[.08] hover:text-white";

export default async function AdminAnimePage({searchParams}:{searchParams:Promise<{msg?:string;edit?:string;q?:string;type?:string;year?:string;dub?:string;page?:string}>}) {
  const {msg,edit,q,type,year,dub,page}=await searchParams;
  const db=await requireAdmin();
  const pageNumber=Math.max(1,Number(page)||1);
  let query=db.from("anime").select("id,title,media_type,fan_dub,year,cover_url,created_at",{count:"exact"}).order("created_at",{ascending:false});
  if(q?.trim()) query=query.ilike("title",`%${q.trim()}%`);
  if(type && ["anime","movie","series"].includes(type)) query=query.eq("media_type",type);
  if(year && /^\\d{4}$/.test(year)) query=query.eq("year",Number(year));
  if(dub==="yes") query=query.eq("fan_dub",true);
  if(dub==="no") query=query.eq("fan_dub",false);
  const [{data:list,error,count},{data:item}] = await Promise.all([
    query.range((pageNumber-1)*50,pageNumber*50-1),
    db.from("anime").select("*").eq("id",Number(edit)||0).maybeSingle()
  ]);
  const total=count??0;
  const pages=Math.max(1,Math.ceil(total/50));
  const params=new URLSearchParams();
  if(q)params.set("q",q);if(type)params.set("type",type);if(year)params.set("year",year);if(dub)params.set("dub",dub);
  const pageHref=(n:number)=>{const next=new URLSearchParams(params);next.set("page",String(n));return `/admin/anime?${next.toString()}`;};
  const field=(name:string,label:string,typeName="text")=><label className="block space-y-1.5"><span className="text-xs font-medium text-neutral-400">{label}</span><input type={typeName} name={name} placeholder={label} defaultValue={item?.[name]??""} className={input}/></label>;

  return <main className="mx-auto w-full max-w-[1500px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
    <PageHeader eyebrow="Catalogue management" title="Anime Manager" description="Manage your series, artwork and episode catalogue." action={<a href="#anime-editor" className={primary}><Plus size={16}/> Add series</a>}/>
    <div className="flex flex-col justify-between gap-3 border-b border-white/[.08] pb-3 lg:flex-row lg:items-center">
      <nav className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-white/[.08] bg-[#111] p-1 text-xs"><Link href="/admin/anime" className="rounded-full bg-[#303030] px-4 py-2 font-semibold text-white">Series</Link><Link href="/admin/episodes" className="rounded-full px-4 py-2 text-neutral-400 hover:bg-white/[.05] hover:text-white">Episodes</Link><Link href="/admin/blakite" className="rounded-full px-4 py-2 text-neutral-400 hover:bg-white/[.05] hover:text-white">Fan Dub</Link><Link href="/admin/sources" className="rounded-full px-4 py-2 text-neutral-400 hover:bg-white/[.05] hover:text-white">Sources</Link></nav>
      <div className="flex flex-col gap-2 sm:flex-row"><form action={importAnime} className="flex gap-2"><input name="anilist_id" inputMode="numeric" required placeholder="AniList ID" aria-label="AniList ID" className={input+" w-32"}/><button className={secondary}><UploadCloud size={15}/> Import</button></form><form className="flex gap-2"><label className="relative min-w-0 flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"/><input name="q" defaultValue={q} placeholder="Search series..." aria-label="Search series" className={input+" min-w-[160px] pl-9"}/></label><button className={secondary}>Search</button></form></div>
    </div>
    {msg&&<p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[.07] px-4 py-3 text-sm text-emerald-200">{msg}</p>}
    <FilterBar className="sm:grid-cols-3"><select name="type" defaultValue={type??""} aria-label="Filter media type" className={input}><option value="">All media types</option><option value="anime">Anime</option><option value="movie">Movie</option><option value="series">TV Series</option></select><input name="year" inputMode="numeric" defaultValue={year??""} placeholder="Filter by year" aria-label="Filter by year" className={input}/><div className="flex gap-2"><select name="dub" defaultValue={dub??""} aria-label="Filter Fan Dub" className={input}><option value="">All categories</option><option value="yes">Fan Dub</option><option value="no">Standard</option></select><button className={secondary}>Filter</button><Link href="/admin/anime" className={secondary}>Reset</Link></div></form>
    <section className="overflow-hidden rounded-2xl border border-white/[.09] bg-[#080808]">
      <div className="flex items-center justify-between border-b border-white/[.08] px-4 py-4 sm:px-5"><div><h2 className="text-sm font-semibold text-white">Series ({total})</h2><p className="mt-1 text-[11px] text-neutral-500">Showing {(total===0?0:(pageNumber-1)*50+1)}–{Math.min(pageNumber*50,total)} of {total}</p></div><span className="rounded-full border border-white/10 px-3 py-1 text-[10px] text-neutral-400">Library</span></div>
      {error?<div role="alert" className="p-10 text-center text-sm text-red-300">Could not load the anime library.</div>:<DataTable rows={(list??[]).map((a:any)=>({...a,media_type:a.media_type||"Anime",fan_dub:a.fan_dub?"Fan Dub":"Standard",year:a.year??"—",created_at:a.created_at?new Date(a.created_at).toLocaleDateString():"—"}))} columns={[{key:"id",label:"ID",className:"font-mono text-[11px] text-neutral-500"},{key:"title",label:"Name",className:"max-w-[260px] truncate font-semibold text-neutral-100"},{key:"fan_dub",label:"Access"},{key:"media_type",label:"Media"},{key:"year",label:"Year"},{key:"created_at",label:"Created"}]} emptyTitle="No series found" emptyDescription="Try another filter or add a new series." actions={[{label:"Edit",hrefPrefix:"/admin/anime?edit="},{label:"Episodes",hrefPrefix:"/admin/episodes?anime="}]}/>}
      <div className="flex items-center justify-between border-t border-white/[.08] px-4 py-3"><span className="text-[11px] text-neutral-500">Page {pageNumber} of {pages}</span><div className="flex gap-2"><Link aria-disabled={pageNumber<=1} href={pageHref(Math.max(1,pageNumber-1))} className={secondary+" min-h-8 px-3 py-1 text-xs"}>Previous</Link><Link aria-disabled={pageNumber>=pages} href={pageHref(Math.min(pages,pageNumber+1))} className={secondary+" min-h-8 px-3 py-1 text-xs"}>Next</Link></div></div>
    </section>
    <section id="anime-editor" className="rounded-2xl border border-white/[.09] bg-[#101010] p-4 sm:p-5"><details open={Boolean(item)}><summary className="flex cursor-pointer list-none items-center gap-3 text-sm font-semibold text-white"><span className="grid size-9 place-items-center rounded-xl bg-cyan-400/10 text-cyan-200"><Tv2 size={17}/></span>{item?"Edit series":"Add a series manually"}<span className="ml-auto text-xs font-normal text-neutral-500">Expand</span></summary><form key={item?.id??"new"} action={saveAnime} className="mt-5 grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={item?.id??""}/><label className="block space-y-1.5 sm:col-span-2"><span className="text-xs text-neutral-400">Title</span><input name="title" required defaultValue={item?.title??""} placeholder="Series title" className={input}/></label><label className="flex items-center gap-3 rounded-xl border border-white/[.08] bg-[#080808] px-3 py-3 text-sm text-neutral-300"><input type="hidden" name="fan_dub" value="false"/><input type="checkbox" name="fan_dub" value="true" defaultChecked={item?.fan_dub===true} className="size-4 accent-cyan-400"/> Fan Dub</label><label className="block space-y-1.5"><span className="text-xs text-neutral-400">Media type</span><select name="media_type" defaultValue={item?.media_type??"anime"} className={input}><option value="anime">Anime</option><option value="movie">Movie</option><option value="series">TV Series</option></select></label><label className="block space-y-1.5 sm:col-span-2"><span className="text-xs text-neutral-400">Description</span><textarea name="description" rows={3} defaultValue={item?.description??""} className={input}/></label>{field("cover_url","Poster URL")} {field("banner_url","Banner URL")} {field("trailer_url","Trailer URL")} {field("year","Year","number")} {field("total_episodes","Total episodes","number")} {field("tmdb_id","TMDB ID")} {field("season_number","Season number","number")}<label className="block space-y-1.5 sm:col-span-2"><span className="text-xs text-neutral-400">Genres</span><input name="genres" placeholder="Action, Adventure, Fantasy" defaultValue={Array.isArray(item?.genres)?item.genres.join(", "):item?.genres??""} className={input}/></label><div className="flex gap-2 border-t border-white/[.08] pt-4 sm:col-span-2"><button className={primary}>{item?"Save changes":"Create series"}</button>{item&&<Link href="/admin/anime" className={secondary}>Cancel</Link>}</div></form></details></section>
  </main>;
}
