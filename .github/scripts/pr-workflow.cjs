// Only load this helper from the default-branch revision of a workflow_run event.
async function findPull(github, context) {
  const run = context.payload.workflow_run;
  const repoId = context.payload.repository.id;
  if (run.repository.id !== repoId || !run.head_repository) return;

  const associated = run.pull_requests ?? [];
  let candidates;
  if (associated.length === 1) {
    candidates = [
      (
        await github.rest.pulls.get({
          ...context.repo,
          pull_number: associated[0].number,
        })
      ).data,
    ];
  } else if (associated.length === 0 && run.head_branch) {
    candidates = await github.paginate(github.rest.pulls.list, {
      ...context.repo,
      state: "open",
      head: run.head_repository.owner.login + ":" + run.head_branch,
    });
  } else {
    return;
  }
  const matches = candidates.filter(
    (pr) =>
      pr.state === "open" &&
      pr.base.repo.id === repoId &&
      pr.head.repo?.id === run.head_repository.id &&
      pr.head.ref === run.head_branch &&
      (pr.head.sha === run.head_sha ||
        pr.merge_commit_sha === run.head_sha ||
        (associated.length === 1 && associated[0].head.sha === pr.head.sha)),
  );
  if (matches.length === 1) return matches[0];
}

async function adjustLabels(github, context, pr, add, remove) {
  const request = { ...context.repo, issue_number: pr.number };
  for (const name of remove) {
    try {
      await github.rest.issues.removeLabel({ ...request, name });
    } catch (error) {
      if (error.status !== 404) throw error;
    }
  }
  if (add.length)
    await github.rest.issues.addLabels({ ...request, labels: add });
}

// Fork review workflows have read-only tokens. Re-read GitHub's review or
// comment when the trusted follow-up runs. Reruns and ambiguous events do nothing.
async function reviewLabels(github, context) {
  const run = context.payload.workflow_run;
  if (
    run.run_attempt !== 1 ||
    !["pull_request_review", "pull_request_review_comment"].includes(run.event)
  )
    return;
  const pr = await findPull(github, context);
  if (!pr) return;
  const started = Date.parse(run.created_at);
  const nearRun = (date) => {
    const age = started - Date.parse(date);
    return age >= -5000 && age <= 120000;
  };
  if (run.event === "pull_request_review_comment") {
    if (run.actor.id !== pr.user.id) return;
    const comments = await github.paginate(
      github.rest.pulls.listReviewComments,
      {
        ...context.repo,
        pull_number: pr.number,
        since: new Date(started - 120000).toISOString(),
        sort: "updated",
        direction: "desc",
        per_page: 100,
      },
    );
    if (
      comments.some(
        (comment) =>
          comment.user.id === pr.user.id && nearRun(comment.updated_at),
      )
    ) {
      await adjustLabels(github, context, pr, [], ["waiting for update"]);
    }
    return;
  }
  const query = `
    query($owner: String!, $repo: String!, $number: Int!, $after: String) {
      repository(owner: $owner, name: $repo) {
        pullRequest(number: $number) {
          reviews(first: 100, after: $after) {
            nodes { author { login } authorAssociation state updatedAt }
            pageInfo { hasNextPage endCursor }
          }
        }
      }
    }`;
  const reviews = [];
  let after = null;
  do {
    const result = await github.graphql(query, {
      ...context.repo,
      number: pr.number,
      after,
    });
    const page = result.repository.pullRequest.reviews;
    reviews.push(...page.nodes);
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  const eligible = reviews.filter(
    (review) =>
      review.state !== "PENDING" &&
      nearRun(review.updatedAt) &&
      (review.state === "DISMISSED" ||
        (review.author?.login === run.actor.login &&
          ["OWNER", "MEMBER", "COLLABORATOR"].includes(
            review.authorAssociation,
          ))),
  );
  if (eligible.length !== 1) return;
  const review = eligible[0];
  if (review.state === "DISMISSED") {
    await adjustLabels(github, context, pr, [], ["waiting for update"]);
  } else {
    const add =
      review.state === "CHANGES_REQUESTED" ? ["waiting for update"] : [];
    await adjustLabels(github, context, pr, add, ["waiting for review"]);
  }
}

module.exports = { findPull, adjustLabels, reviewLabels };
