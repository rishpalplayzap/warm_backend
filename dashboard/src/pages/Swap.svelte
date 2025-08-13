<script lang="ts">
  import axios from "axios";
  import { currencies, status, txnstatus, SwapMode } from "../lib/walletUtil";
  import { type TransfersData } from "../lib/types";

  import { getStatusByNumber, getObjectEntries } from "../lib/Util.js";
  import Pagination from "../lib/Pagination.svelte";
  import DateFilter from "../lib/DateFilter.svelte";
  import Address from "../lib/Address.svelte";
  import UserLink from "../lib/UserLink.svelte";
  interface SwapData {
    id: number;
    user_id: number;
    user_name: string;
    mode: number;
    status: number;
    amount: number;
    hash: string;
    transfers: TransfersData[];
    created_at: string;
  }

  let tableData: SwapData[] = []; // Stores fetched table data
  let loading: boolean = false; // Loading state for table refresh
  let errorMessage = ""; // Error state for failed fetches

  // Bind selected values
  let searchDateStart;
  let searchDateEnd;

  // let selectedCurrency;
  let searchSlug;
  let selectedStatus;
  let searchAddress;
  let searchPublicSlug;

  let pageNumber = 1;
  let pageSize = 10;

  async function fetchData() {
    loading = true;
    errorMessage = "";

    const body = {
      page: pageNumber,
      limit: pageSize,
      startdate: searchDateStart,
      enddate: searchDateEnd,

      status: selectedStatus,
      slug: searchSlug,
      // currency: selectedCurrency,
      // address: searchAddress,
      publicSlug: searchPublicSlug,
    };

    try {
      const response = await axios.get(`/api/admin/swap_values`, {
        params: body,
      });
      tableData = response.data; // Store the fetched data in tableData
    } catch (error) {
      errorMessage = "Failed to fetch data.";
      console.error(error);
    } finally {
      loading = false;
    }
  }

  async function approve(id) {
    try {
      const response = await axios.get(`/api/admin/swap_values/approve/${id}`);
      alert(JSON.stringify(response.data));

      fetchData();
    } catch (error) {
      alert(JSON.stringify(error.response.data));
    }
    // return json;
  }

  fetchData();
</script>

<!-- <button on:click={increment}>
  count is {count}
</button> -->

<div class="Container">
  <h1>Swap Requests</h1>

  <div class="Filter">
    <DateFilter bind:searchDateStart bind:searchDateEnd />

    <input
      type="text"
      name="publicSlug"
      id="publicSlug"
      bind:value={searchSlug}
      placeholder="transaction id"
    />
    <!-- <input
      type="text"
      name="address"
      id="searchAddress"
      bind:value={searchAddress}
      placeholder="Address"
    /> -->
    <input
      type="text"
      name="publicUserSlug"
      id="publicUserSlug"
      bind:value={searchPublicSlug}
      placeholder="public user id"
    />
    <!-- Currency Dropdown -->
    <!-- <select bind:value={selectedCurrency}>
      <option disabled value="">Select a currency</option>
      {#each getObjectEntries(currencies) as [key, value]}
        <option value={key}>{value}</option>
      {/each}
    </select> -->

    <!-- Status Dropdown -->
    <select bind:value={selectedStatus}>
      <option disabled value="">Select a status</option>
      {#each getObjectEntries(status) as [key, value]}
        <option {value}>{key}</option>
      {/each}
    </select>

    <button on:click={fetchData}>submit</button>
  </div>

  {#if loading}
    <span>LOADING...</span>
  {:else if errorMessage}
    <span>ERROR: {errorMessage}</span>
  {:else}
    <Pagination bind:pageNumber {fetchData} />

    <table>
      <tr>
        <th>#</th>
        <th>Username</th>
        <!-- <th>Reciever Address</th> -->
        <th>Amount</th>
        <th>Status</th>
        <th>Response / Reciever Address</th>
        <th>Date</th>
        <th>Actions</th>
      </tr>
      {#each tableData as item, index}
        <tr class="value">
          <td>{item.id}</td>
          <td>
            <UserLink {item} />
          </td>
          <td>
            {item.amount}
            <br />
            {getStatusByNumber(item.mode, SwapMode)}
            <!-- <br /> {currencies[item.currency]} -->
          </td>
          <td>
            {#each item.transfers as txn}
              {getStatusByNumber(txn.status, txnstatus)}
              <hr />
            {/each}
          </td>
          <td style="text-align: left;">
            {#each item.transfers as txn}
              <pre style="white-space: pre-wrap">
                {#if txn.tx_hash !== null}
                  <Address
                    receiver={txn.tx_hash}
                  />
                  {txn.tx_hash.substring(0, 15) +
                    "..." +
                    txn.tx_hash.substring(
                      txn.tx_hash.length - 15,
                      txn.tx_hash.length
                    )}
                {:else}
                  {txn.resp}
                {/if}
              </pre>
              {#if txn.status === txnstatus.FAILED || txn.status === txnstatus.PROCESSING}
                <button
                  on:click={() => {
                    approve(txn.id);
                  }}>Reinit</button
                >
              {/if}
            {/each}
          </td>
          <td>{new Date(item.created_at).toString()}</td>
          <td>
            {#if item.status === txnstatus.PENDING}
              <button
                on:click={() => {
                  approve(item.id);
                }}>Approve</button
              >
            {/if}
          </td>
        </tr>
      {/each}
    </table>
  {/if}
</div>

<style>
  .Container {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
</style>
