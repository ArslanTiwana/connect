import { getDb } from '@/lib/db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET() {
  const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'};
  try {
    await getDb().$queryRaw`SELECT 1`;
    return Response.json({status:'ok'}, {headers});
  } catch {
    // Public response intentionally contains no connection/config/error details.
    return Response.json({status:'unavailable'}, {status:503,headers});
  }
}
