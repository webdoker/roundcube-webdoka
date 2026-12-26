<?php
// Apply only to combined search rows. Keep original IDs for editing and selection.
function wd_unique_search_rows(array $records): array
{
    $seen = [];
    $result = [];
    // Personal, connected books, trusted senders, recent recipients.
    $rank = static fn($r) => ['0'=>0,'2'=>2,'1'=>3][(string)$r['sourceid']] ?? 1;
    uasort($records, static fn($a,$b) => $rank($a) <=> $rank($b)
        ?: ((string)$a['sourceid'] <=> (string)$b['sourceid'])
        ?: ((string)$a['ID'] <=> (string)$b['ID']));
    foreach ($records as $key => $row) {
        $emails = [];
        if (($row['_type'] ?? 'person') === 'person') {
            foreach (rcube_addressbook::get_col_values('email', $row, true) as $email) {
                $addr = mb_strtolower(trim((string)$email));
                if (str_contains($addr,'@')) $emails[$addr] = true;
            }
        }
        // Never hide a card containing another distinct address.
        if ($emails && !array_diff_key($emails, $seen)) continue;
        $seen += $emails;
        $result[$key] = $row;
    }
    return $result;
}
