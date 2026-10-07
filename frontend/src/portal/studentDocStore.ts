/* eslint-disable @typescript-eslint/no-explicit-any */
import { SERVER, api, dataUrlToBlob, errorText } from "../api/client";
import { ids } from "../api/server";
import type { DocFile } from "../admission/data";
import { DOCUMENTS } from "../content";
import { uid, update, type DocMeta, type Student } from "./db";
import { delFile, putFile, registerFile } from "./files";

/**
 * Documents of an enrolled student, uploaded while editing the student.
 *  - demo mode   : metadata is kept on the student record, the file in this browser's IndexedDB
 *  - server mode : kept on the server (/api/admin/students/{id}/documents), listed when the Edit form opens
 */
export const STUDENT_DOC_LABELS = [...DOCUMENTS, "Other"];
export const studentDocKey = (code: string, docId: string) => `student:${code}:${docId}`;

const serverId = (code: string): number => {
  const v = ids.student.get(code);
  if (v == null) throw new Error("This student is not saved on the server yet. Please reload and try again.");
  return v;
};

/** Server mode only — the demo list comes straight from the student record. */
export async function loadStudentDocs(st: Student): Promise<DocMeta[]> {
  const list = await api<any[]>("GET", `/api/admin/students/${serverId(st.id)}/documents`);
  return list.map((d): DocMeta => {
    const id = String(d.id);
    registerFile(studentDocKey(st.id, id), d.fileId);
    return { id, label: String(d.label ?? ""), name: String(d.fileName ?? "document"), type: String(d.contentType ?? ""), size: Number(d.sizeBytes ?? 0), addedAt: String(d.addedAt ?? "") };
  });
}

/** Returns an error text, or "" when saved. */
export async function addStudentDoc(st: Student, label: string, doc: DocFile, who: string): Promise<string> {
  try {
    if (SERVER) {
      const fd = new FormData();
      fd.append("label", label);
      fd.append("file", dataUrlToBlob(doc.data), doc.name);
      await api("POST", `/api/admin/students/${serverId(st.id)}/documents`, undefined, { form: fd });
      return "";
    }
    const id = uid("doc");
    await putFile(studentDocKey(st.id, id), doc.data);
    update(
      (c) => {
        const x = c.students.find((y) => y.id === st.id);
        if (!x) return;
        x.docs = [...(x.docs ?? []), { id, label, name: doc.name, type: doc.type, size: doc.size, addedAt: new Date().toISOString() }];
      },
      who,
      `Uploaded ${label} for student ${st.name}`
    );
    return "";
  } catch (e) {
    return errorText(e);
  }
}

/** Returns an error text, or "" when deleted. */
export async function removeStudentDoc(st: Student, doc: DocMeta, who: string): Promise<string> {
  try {
    if (SERVER) {
      await api("DELETE", `/api/admin/students/${serverId(st.id)}/documents/${doc.id}`);
      return "";
    }
    await delFile(studentDocKey(st.id, doc.id));
    update(
      (c) => {
        const x = c.students.find((y) => y.id === st.id);
        if (x) x.docs = (x.docs ?? []).filter((d) => d.id !== doc.id);
      },
      who,
      `Deleted a document (${doc.label}) of student ${st.name}`
    );
    return "";
  } catch (e) {
    return errorText(e);
  }
}
