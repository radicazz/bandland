import Link from "next/link";

import { Container } from "@/components/Container";

export default function AdminNotFound() {
  return (
    <Container className="py-6 sm:py-10">
      <div className="panel p-5 sm:p-8">
        <p className="kicker">Admin</p>
        <h1 className="headline mt-4 text-4xl">Not found</h1>
        <p className="mt-3 text-sm text-text-muted">
          This record does not exist. It may have been deleted.
        </p>
        <Link href="/admin/dashboard" className="btn-zine mt-6">
          Back to dashboard
        </Link>
      </div>
    </Container>
  );
}
