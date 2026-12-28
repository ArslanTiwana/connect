"use client";
import { useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  Building2,
  Users,
  RefreshCw,
  Download,
  Search,
  Plus,
} from "lucide-react";
import { api, Modal, readFile, Title } from "./ui";
import {
  activeProfile,
  blankBusiness,
  blankRole,
  categoryName,
  channels,
  matchesProfile,
  publication,
  submission,
  validContact,
  validSite,
  type Business,
  type Category,
  type Change,
  type Channels,
  type Details,
  type Kind,
  type Listing,
  type Network,
  type Occupation,
  type Profile,
} from "../../../../network";

type Tab = "Profiles" | "Opportunities" | "Help requests" | "Categories";
type Panel =
  | "Professional profile"
  | "Business record"
  | "Add occupation"
  | "Edit occupation"
  | "New category"
  | "Edit category"
  | "Listing"
  | "Remove listing?"
  | "Directory export"
  | "Remove business?";
const tabs: Tab[] = [
  "Profiles",
  "Opportunities",
  "Help requests",
  "Categories",
];
async function load(change: Change): Promise<Network> {
  return (await api({ op: "network", change })).network;
}
const newCategory = (kind: Kind): Category => ({
  id: "",
  kind,
  name: "",
  version: 0,
  active: true,
});
const reach = (contact: Channels) =>
  channels(contact).map(([k, v]) => (
    <p key={k}>
      <strong>{k}</strong> {v}
    </p>
  ));
function Photo({ member, image }: { member: string; image: string }) {
  const [src, S] = useState("");
  useEffect(() => {
    if (image.startsWith("data:")) return;
    let live = true;
    load({ op: "image", member, image })
      .then((x) => {
        if (live) S(x.image || "error");
      })
      .catch(() => {
        if (live) S("error");
      });
    return () => {
      live = false;
    };
  }, [member, image]);
  const url = image.startsWith("data:") ? image : src;
  return url && url !== "error" ? (
    <div
      className="work-photo"
      role="img"
      aria-label="Business photograph"
      style={{ backgroundImage: "url(" + url + ")" }}
    />
  ) : (
    <small>{url ? "Photo unavailable" : "Loading photo…"}</small>
  );
}
function ContactFields({
  value,
  onChange,
}: {
  value: Channels;
  onChange: (c: Channels) => void;
}) {
  return (
    <>
      <h3>Shared contact details</h3>
      <small>
        Only enter methods the member agreed to share. Personal contact
        restrictions still apply to matching numbers and emails.
      </small>
      {(["phone", "whatsapp", "email"] as const).map((k) => (
        <label key={k}>
          {k === "phone" ? "Phone" : k === "email" ? "Email" : "WhatsApp"}
          <input
            value={value[k]}
            type={k === "email" ? "email" : "tel"}
            maxLength={k === "email" ? 254 : 24}
            onChange={(e) => onChange({ ...value, [k]: e.target.value })}
          />
        </label>
      ))}
      {!validContact(value) && (
        <p className="danger">Check the contact details.</p>
      )}
    </>
  );
}
export function NetworkDesk({
  canExport,
  registry,
}: {
  canExport: boolean;
  registry: boolean;
}) {
  const [data, D] = useState<Network>(),
    [tab, T] = useState<Tab>("Profiles"),
    [panel, M] = useState<Panel>(),
    [query, Q] = useState(""),
    [filter, F] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [notice, N] = useState("");
  const [profile, P] = useState<Profile>(),
    [role, R] = useState<Occupation>(blankRole),
    [index, J] = useState(-1),
    [company, C] = useState<Business>(blankBusiness),
    [consent, O] = useState(false),
    [category, A] = useState<Category>(newCategory("Profession")),
    [ad, L] = useState<Listing>(),
    [print, W] = useState<string[][]>();
  useEffect(() => {
    let live = true;
    load({ op: "read" })
      .then((n) => {
        if (live) D(n);
      })
      .catch((err) => {
        if (live) E(err.message);
      });
    return () => {
      live = false;
    };
  }, []);
  function open(p?: Panel) {
    M(p);
    E("");
    N("");
  }
  function edit(x: Profile) {
    P(x);
    O(false);
    open("Professional profile");
  }
  function update(patch: Partial<Details>) {
    if (profile) P({ ...profile, details: { ...profile.details, ...patch } });
  }
  function business(patch: Partial<Business>) {
    C({ ...company, ...patch });
  }
  function go(t: Tab) {
    open();
    T(t);
    F("");
    Q("");
  }
  async function run(change: Change, note = "") {
    if (busy) return;
    B(true);
    E("");
    N("");
    try {
      D(await load(change));
      open();
      N(note);
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  async function download(format: "xlsx" | "pdf") {
    B(true);
    E("");
    try {
      const res = await api({ op: "network", format });
      if (res.rows) {
        W(res.rows);
        open();
      } else {
        open();
        N("Directory downloaded.");
      }
    } catch (err) {
      E((err as Error).message);
    } finally {
      B(false);
    }
  }
  async function upload(files: File[]) {
    if (!files.length) return;
    B(true);
    E("");
    try {
      if (
        files.length + company.images.length > 4 ||
        files.reduce((t, f) => t + f.size, 0) > 2097152
      )
        throw Error();
      const images = company.images.concat(
        await Promise.all(files.map((f) => readFile(f))),
      );
      if (
        images.reduce((n, v) => n + (v.startsWith("data:") ? v.length : 0), 0) >
        2800000
      )
        throw Error();
      business({ images });
    } catch {
      E("Select up to four JPEG or PNG photographs, 2 MB in total.");
    } finally {
      B(false);
    }
  }
  if (print)
    return (
      <section className="printout work-print">
        <div className="bar">
          <button onClick={() => W(undefined)}>Back</button>
          <button onClick={() => window.print()}>Print or save PDF</button>
        </div>
        <h1>Professional directory</h1>
        {print.length === 1 ? (
          <p>No shared profiles to export.</p>
        ) : (
          print.slice(1).map((r, i) => (
            <article key={i}>
              <h2>{r[0]}</h2>
              {r.slice(1).map(
                (v, k) =>
                  v && (
                    <p key={k}>
                      <strong>{print[0][k + 1]}</strong> {v}
                    </p>
                  ),
              )}
            </article>
          ))
        )}
      </section>
    );
  const refresh = (
    <button disabled={busy} onClick={() => run({ op: "read" })}>
      <RefreshCw />
      Refresh
    </button>
  );
  if (!data)
    return (
      <>
        <Title title="Professional network">{refresh}</Title>
        <p>{error || "Loading records…"}</p>
      </>
    );
  const { categories, profiles, listings } = data;
  const name = (id: string) => categoryName(categories, id);
  const match = (s: string) =>
    s.toLowerCase().includes(query.toLowerCase().trim());
  const people = profiles.filter(
    (p) =>
      matchesProfile(p, categories, query, "", "") &&
      (!filter ||
        (filter === "offline"
          ? p.offline
          : filter === "listed"
            ? p.visibility === "Directory"
            : p.details.business)),
  );
  const tags = categories.filter(
    (c) => match(c.name) && (!filter || filter === c.kind),
  );
  const posts = listings.filter(
    (x) =>
      (tab === "Help requests" ? x.kind === "Help" : x.kind !== "Help") &&
      match([x.title, x.location, x.name, name(x.category)].join(" ")),
  );
  const stats = [
    [
      "Directory profiles",
      profiles.filter((p) => p.visibility === "Directory").length,
      Users,
    ],
    [
      "Businesses",
      profiles.filter((p) => p.details.business).length,
      Building2,
    ],
    [
      "Open opportunities",
      listings.filter((l) => l.kind !== "Help" && l.state === "Published")
        .length,
      BriefcaseBusiness,
    ],
  ] as const;
  const columns =
    tab === "Profiles"
      ? ["Member", "Occupation", "Business", "Visibility", "Actions"]
      : tab === "Categories"
        ? ["Category", "Type", "Status", "Actions"]
        : ["Title", "Member", "Category", "Status", "Actions"];
  const warn = error && (
    <p className="danger" role="alert">
      {error}
    </p>
  );
  const fields = profile?.details;
  const choose = (kind: Kind, value: string, change: (id: string) => void) => (
    <label>
      Category
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">Choose category</option>
        {categories
          .filter((c) => c.kind === kind && (c.active || c.id === value))
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.active ? "" : " (inactive)"}
            </option>
          ))}
      </select>
    </label>
  );
  const preview = (x: Business) => (
    <>
      <h3>{x.name}</h3>
      <p>{name(x.category)}</p>
      <p>{x.description}</p>
      <p>{x.location}</p>
      <p>{x.website}</p>
      {reach(x.contact)}
      {x.images.map((img) => (
        <Photo key={img} member={profile!.member} image={img} />
      ))}
    </>
  );
  return (
    <section className="wf campaign-desk event-desk work-desk">
      <Title title="Professional network">
        {refresh}
        {canExport && (
          <button onClick={() => open("Directory export")}>
            <Download />
            Export directory
          </button>
        )}
        {registry && (
          <button
            className="primary"
            onClick={() => {
              go("Profiles");
              F("offline");
              N("Choose a member without an account to enter their details.");
            }}
          >
            <Plus />
            Add profile
          </button>
        )}
      </Title>
      <div className="wf-metrics">
        {stats.map(([label, n, Icon]) => (
          <div className="panel stack tight" key={label}>
            <span className="bar">
              <small>{label}</small>
              <Icon size={19} />
            </span>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <div className="tabs row">
        {tabs.map((t) => (
          <button key={t} aria-current={t === tab} onClick={() => go(t)}>
            {t}
          </button>
        ))}
      </div>
      {!panel && warn}
      {notice && <p role="status">{notice}</p>}
      <section className="table">
        <div className="filters bar">
          <h2>{tab === "Profiles" ? "Professional records" : tab}</h2>
          <div className="search">
            <Search />
            <input
              type="search"
              aria-label="Search network"
              placeholder={
                tab === "Profiles" ? "Member, skill or business" : "Search"
              }
              value={query}
              onChange={(e) => Q(e.target.value)}
            />
          </div>
          {tab === "Profiles" && (
            <select
              aria-label="Profile filter"
              value={filter}
              onChange={(e) => F(e.target.value)}
            >
              <option value="">All records</option>
              {registry && <option value="offline">Without accounts</option>}
              <option value="listed">Directory only</option>
              <option value="business">Has business</option>
            </select>
          )}
          {tab === "Categories" && (
            <>
              <select
                aria-label="Category filter"
                value={filter}
                onChange={(e) => F(e.target.value)}
              >
                <option value="">All types</option>
                <option>Profession</option>
                <option>Business</option>
              </select>
              <button
                className="primary"
                onClick={() => {
                  A(
                    newCategory(
                      filter === "Business" ? "Business" : "Profession",
                    ),
                  );
                  open("New category");
                }}
              >
                Add category
              </button>
            </>
          )}
        </div>
        <div className="wf-grid">
          <table>
            <thead>
              <tr>
                {columns.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tab === "Profiles"
                ? people.map((p) => (
                    <tr key={p.member}>
                      <td>
                        <strong>{p.name}</strong>
                        <small>
                          {p.offline ? "No account" : "Member managed"}
                        </small>
                      </td>
                      <td data-field="Occupation">
                        {p.details.roles.map((r) => r.role).join(", ") || "—"}
                      </td>
                      <td data-field="Business">
                        {p.details.business?.name || "—"}
                      </td>
                      <td data-field="Visibility">
                        <span className="wf-state">
                          {!p.version ? "Unlisted" : p.visibility}
                        </span>
                      </td>
                      <td>
                        <div className="row">
                          <button onClick={() => edit(p)}>
                            {p.editable
                              ? p.version
                                ? "Edit"
                                : "Add details"
                              : "View"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                : tab === "Categories"
                  ? tags.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.name}</strong>
                        </td>
                        <td data-field="Type">{c.kind}</td>
                        <td data-field="Status">
                          {c.active ? "Active" : "Inactive"}
                        </td>
                        <td>
                          <button
                            onClick={() => {
                              A(c);
                              open("Edit category");
                            }}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))
                  : posts.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.title}</strong>
                          <small>
                            {p.kind} / {p.location || "Location unspecified"}
                          </small>
                        </td>
                        <td data-field="Member">{p.name}</td>
                        <td data-field="Category">{name(p.category)}</td>
                        <td data-field="Status">{p.state}</td>
                        <td>
                          <button
                            onClick={() => {
                              L(p);
                              open("Listing");
                            }}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
            </tbody>
          </table>
        </div>
        {!(tab === "Profiles" ? people : tab === "Categories" ? tags : posts)
          .length && (
          <div className="wf-empty">
            {query || filter
              ? "No matching records."
              : tab === "Profiles"
                ? "No professional profiles available."
                : "Nothing here yet."}
          </div>
        )}
      </section>
      {panel && (
        <Modal
          title={panel}
          close={() => {
            if (!busy)
              open(
                panel === "Add occupation" ||
                  panel === "Edit occupation" ||
                  panel === "Business record" ||
                  panel === "Remove business?"
                  ? "Professional profile"
                  : undefined,
              );
          }}
        >
          <div className="stack">
            {panel === "Directory export" && (
              <>
                <p>
                  Include only directory listings and contact methods shared
                  with the whole biradari. Restricted identities, private drafts
                  and photographs are excluded.
                </p>
                <div className="row">
                  <button disabled={busy} onClick={() => download("xlsx")}>
                    Excel
                  </button>
                  <button disabled={busy} onClick={() => download("pdf")}>
                    PDF
                  </button>
                </div>
              </>
            )}
            {panel === "Listing" && ad && (
              <>
                <small>
                  {ad.kind} / {name(ad.category)}
                </small>
                <h3>{ad.title}</h3>
                <strong>{ad.name}</strong>
                <p>{ad.location}</p>
                <p className="wf-reason">{ad.description}</p>
                {reach(ad.contact)}
                <button
                  className="danger"
                  onClick={() => open("Remove listing?")}
                >
                  Remove listing
                </button>
              </>
            )}
            {panel === "Remove listing?" && ad && (
              <>
                <p>Remove “{ad.title}” from the family network?</p>
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() =>
                    run(
                      { op: "delete", id: ad.id, version: ad.version },
                      "Listing removed.",
                    )
                  }
                >
                  Confirm removal
                </button>
              </>
            )}
            {(panel === "New category" || panel === "Edit category") && (
              <>
                <label>
                  Type
                  <select
                    disabled={!!category.id}
                    value={category.kind}
                    onChange={(e) =>
                      A({ ...category, kind: e.target.value as Kind })
                    }
                  >
                    <option>Profession</option>
                    <option>Business</option>
                  </select>
                </label>
                <label>
                  Category name
                  <input
                    maxLength={60}
                    value={category.name}
                    onChange={(e) => A({ ...category, name: e.target.value })}
                  />
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={category.active}
                    onChange={() =>
                      A({ ...category, active: !category.active })
                    }
                  />
                  Available for new records
                </label>
                <button
                  disabled={!category.name.trim() || busy}
                  className="primary"
                  onClick={() =>
                    run(
                      {
                        ...category,
                        id: category.id || undefined,
                        op: "category",
                      },
                      "Category saved.",
                    )
                  }
                >
                  Save category
                </button>
              </>
            )}

            {panel === "Professional profile" && profile && fields && (
              <>
                <div className="bar">
                  <h3>{profile.name}</h3>
                  <span className="pill">
                    {profile.editable ? "No account" : "Member managed"}
                  </span>
                </div>
                {fields.roles.map((r, i) => (
                  <section key={i} className="stack tight">
                    <div className="bar">
                      <strong>{r.role}</strong>
                      {profile.editable && (
                        <button
                          onClick={() => {
                            R(r);
                            J(i);
                            open("Edit occupation");
                          }}
                        >
                          Edit role
                        </button>
                      )}
                    </div>
                    <small>
                      {[name(r.category), r.employer, r.experience]
                        .filter(Boolean)
                        .join(" / ")}
                    </small>
                    {r.link && <p>{r.link}</p>}
                  </section>
                ))}
                {profile.editable ? (
                  <>
                    <button
                      disabled={fields.roles.length >= 12}
                      onClick={() => {
                        R(blankRole());
                        J(-1);
                        open("Add occupation");
                      }}
                    >
                      Add occupation
                    </button>
                    <label>
                      Education
                      <input
                        value={fields.education}
                        maxLength={600}
                        onChange={(e) => update({ education: e.target.value })}
                      />
                    </label>
                    <label>
                      Skills
                      <input
                        value={fields.skills}
                        placeholder="Separate skills with commas"
                        maxLength={600}
                        onChange={(e) => update({ skills: e.target.value })}
                      />
                    </label>
                    <ContactFields
                      value={fields.contact}
                      onChange={(contact) => update({ contact })}
                    />
                    {fields.business && <strong>{fields.business.name}</strong>}
                    <div className="row">
                      <button
                        onClick={() => {
                          C(fields.business || blankBusiness());
                          open("Business record");
                        }}
                      >
                        {fields.business ? "Edit business" : "Add business"}
                      </button>
                      {fields.business && (
                        <button onClick={() => open("Remove business?")}>
                          Remove business
                        </button>
                      )}
                    </div>
                    <label>
                      Visibility
                      <select
                        value={profile.visibility}
                        onChange={(e) =>
                          P({
                            ...profile,
                            visibility: e.target.value as Profile["visibility"],
                          })
                        }
                      >
                        {publication.map((v) => (
                          <option key={v} value={v}>
                            {v === "Profile" ? "Member profile only" : v}
                          </option>
                        ))}
                      </select>
                    </label>
                    {profile.restricted && (
                      <small>
                        Identity restrictions apply to this profile and its
                        business.
                      </small>
                    )}
                    {profile.consentAt && (
                      <small>
                        Last permission recorded on{" "}
                        {new Date(profile.consentAt).toLocaleDateString(
                          "en-GB",
                        )}
                        .
                      </small>
                    )}
                    {profile.visibility !== "Private" && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={consent}
                          onChange={() => O(!consent)}
                        />
                        The member gave permission to share these details,
                        contacts and photographs.
                      </label>
                    )}
                    <button
                      className="primary"
                      disabled={
                        busy ||
                        !validContact(fields.contact) ||
                        (profile.visibility !== "Private" &&
                          (!activeProfile(fields) || !consent))
                      }
                      onClick={() =>
                        run(
                          submission(profile, consent),
                          "Professional record saved.",
                        )
                      }
                    >
                      Save profile
                    </button>
                  </>
                ) : (
                  <>
                    <p>{fields.education}</p>
                    <p>{fields.skills}</p>
                    {reach(fields.contact)}
                    {fields.business && preview(fields.business)}
                  </>
                )}
              </>
            )}
            {(panel === "Add occupation" || panel === "Edit occupation") &&
              fields && (
                <>
                  <label>
                    Role
                    <input
                      maxLength={150}
                      value={role.role}
                      onChange={(e) => R({ ...role, role: e.target.value })}
                    />
                  </label>
                  {choose("Profession", role.category, (category) =>
                    R({ ...role, category }),
                  )}
                  <label>
                    Employer
                    <input
                      value={role.employer}
                      maxLength={150}
                      onChange={(e) => R({ ...role, employer: e.target.value })}
                    />
                  </label>
                  <label>
                    Experience
                    <input
                      value={role.experience}
                      maxLength={240}
                      onChange={(e) =>
                        R({ ...role, experience: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Professional link
                    <input
                      type="url"
                      placeholder="https://"
                      value={role.link}
                      maxLength={500}
                      onChange={(e) => R({ ...role, link: e.target.value })}
                    />
                  </label>
                  {!validSite(role.link) && <small>Enter an HTTPS link.</small>}
                  <button
                    className="primary"
                    disabled={
                      !role.role.trim() ||
                      !role.category ||
                      !validSite(role.link)
                    }
                    onClick={() => {
                      update({
                        roles:
                          index < 0
                            ? [...fields.roles, role]
                            : fields.roles.map((r, i) =>
                                i === index ? role : r,
                              ),
                      });
                      open("Professional profile");
                    }}
                  >
                    Save occupation
                  </button>
                  {index >= 0 && (
                    <button
                      onClick={() => {
                        update({
                          roles: fields.roles.filter((_, i) => i !== index),
                        });
                        open("Professional profile");
                      }}
                    >
                      Remove occupation
                    </button>
                  )}
                </>
              )}
            {panel === "Remove business?" && (
              <>
                <p>
                  Remove the business and photographs when you save this
                  profile?
                </p>
                <button
                  onClick={() => {
                    update({ business: null });
                    open("Professional profile");
                  }}
                >
                  Remove business
                </button>
              </>
            )}
            {panel === "Business record" && profile && (
              <>
                <small>Owner • {profile.name}. One business per member.</small>
                <label>
                  Business name
                  <input
                    maxLength={120}
                    value={company.name}
                    onChange={(e) => business({ name: e.target.value })}
                  />
                </label>
                {choose("Business", company.category, (category) =>
                  business({ category }),
                )}
                <label>
                  Description
                  <textarea
                    maxLength={1800}
                    value={company.description}
                    onChange={(e) => business({ description: e.target.value })}
                  />
                </label>
                <label>
                  Location
                  <input
                    maxLength={240}
                    value={company.location}
                    onChange={(e) => business({ location: e.target.value })}
                  />
                </label>
                <label>
                  Website
                  <input
                    maxLength={500}
                    placeholder="https://"
                    value={company.website}
                    onChange={(e) => business({ website: e.target.value })}
                  />
                </label>
                {!validSite(company.website) && (
                  <small>Enter an HTTPS link.</small>
                )}
                <ContactFields
                  value={company.contact}
                  onChange={(contact) => business({ contact })}
                />
                <label>
                  Photographs
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png"
                    disabled={busy || company.images.length >= 4}
                    onChange={(e) => {
                      void upload(Array.from(e.target.files || []));
                      e.target.value = "";
                    }}
                  />
                </label>
                <small>Up to four images, 2 MB per upload.</small>
                {company.images.map((image, i) => (
                  <div
                    key={image.startsWith("data:") ? i : image}
                    className="stack tight"
                  >
                    <Photo image={image} member={profile.member} />
                    <button
                      onClick={() =>
                        business({
                          images: company.images.filter((_, n) => n !== i),
                        })
                      }
                    >
                      Remove photo
                    </button>
                  </div>
                ))}
                <button
                  className="primary"
                  disabled={
                    busy ||
                    !company.name.trim() ||
                    !company.category ||
                    !validContact(company.contact) ||
                    !validSite(company.website)
                  }
                  onClick={() => {
                    update({ business: company });
                    open("Professional profile");
                  }}
                >
                  Save business
                </button>
              </>
            )}
            {warn}
          </div>
        </Modal>
      )}
    </section>
  );
}
