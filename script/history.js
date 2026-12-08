const DOMAIN_SEARCH_BATCH = 1000;
const MAX_DOMAIN_SEARCH_ROUNDS = 50;

/** Hostname without a leading "www.", used to group and delete history by site. */
export function getDomain(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return null;
    }
}

/**
 * Deletes every history entry for a site, not just the ones currently shown in the suggestions.
 * `knownUrls` are deleted too, in case the search misses any of them.
 */
export async function deleteDomainHistory(domain, knownUrls = []) {
    if (!chrome.history) return;

    await Promise.all(knownUrls.map(url => chrome.history.deleteUrl({ url })));

    // history.search matches the text against titles as well, so filter on the hostname and repeat
    // until no matching entries are left.
    for (let round = 0; round < MAX_DOMAIN_SEARCH_ROUNDS; round++) {
        const results = await chrome.history.search({ text: domain, startTime: 0, maxResults: DOMAIN_SEARCH_BATCH });
        const matching = results.filter(item => getDomain(item.url) === domain);
        if (matching.length === 0) break;

        await Promise.all(matching.map(item => chrome.history.deleteUrl({ url: item.url })));
        if (results.length < DOMAIN_SEARCH_BATCH) break;
    }
}
