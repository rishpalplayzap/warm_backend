<script lang="ts">
  import axios from "axios";
  import { type TransfersData } from "../lib/types";
  import { currencies, status, txnstatus } from "../lib/walletUtil";
  import Pagination from "../lib/Pagination.svelte";
  import Address from "../lib/Address.svelte";
  import UserLink from "../lib/UserLink.svelte";
  import { getObjectEntries, getStatusByNumber } from "../lib/Util";
  import DateFilter from "../lib/DateFilter.svelte";

  let pageNumber = 1;
  let pageSize = 10;

  interface WithdrawalData {
    id: number;
    user_id: number;
    user_name: string;
    virtual_id: string;
    receiver: string;
    info: string;
    amount: number;
    actual: number;
    fee: number;
    overlimit: boolean;
    pass_key: string;
    status: number;
    transfers: TransfersData[];
    created_at: string;
    updated_at: string;
  }

  // Bind selected values
  let searchDateStart;
  let searchDateEnd;

  let selectedCurrency = currencies.all;
  let selectedStatus = status.all;
  let searchAddress;

  let tableData: WithdrawalData[];

  let loading: boolean = true;
  let errorMessage: string = "";

  async function fetchData() {
    loading = true;
    errorMessage = "";

    const body = {
      page: pageNumber,
      limit: pageSize,

      startDate: searchDateStart,
      endDate: searchDateEnd,

      status: selectedStatus,
      virtualId: selectedCurrency,
      address: searchAddress,
    };

    try {
      const response = await axios.get(`/api/admin/withdrawals`, {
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
      const response = await axios.get(`/api/admin/withdrawal/approve/${id}`);
      alert(JSON.stringify(response.data));

      fetchData();
    } catch (error) {
      alert(JSON.stringify(error.response.data));
    }
    // return json;
  }
  async function rejected(id) {
    try {
      const response = await axios.get(`/api/admin/withdrawal/rejected/${id}`);
      alert(JSON.stringify(response.data));

      fetchData();
    } catch (error) {
      alert(JSON.stringify(error.response.data));
    }
    // return json;
  }
  async function success(id) {
    try {
      const response = await axios.get(`/api/admin/withdrawal/success/${id}`);
      alert(JSON.stringify(response.data));

      fetchData();
    } catch (error) {
      alert(JSON.stringify(error.response.data));
    }
    // return json;
  }

  fetchData();
</script>

<div class="Container">
  <h1>Withdrawals</h1>
  <div class="Filters">
    <DateFilter bind:searchDateStart bind:searchDateEnd />

    <input
      type="text"
      name="address"
      id="searchAddress"
      bind:value={searchAddress}
      placeholder="Address"
    />
    <!-- Currency Dropdown -->
    <select bind:value={selectedCurrency}>
      <option disabled value="">Select a currency</option>
      {#each getObjectEntries(currencies) as [key, value]}
        <option {value}>{key}</option>
      {/each}
    </select>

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
        <th>Amount </th>
        <th>Reciever Address / Response</th>
        <th>Tx hash/Response</th>
        <th>Status</th>
        <th>Date</th>
        <th>Actions</th>
      </tr>
      {#each tableData as item, index}
        <tr class="value">
          <td>{pageNumber * pageSize - pageSize + index + 1}</td>
          <td>
            <UserLink {item} />
          </td>
          <td>
            {item.amount}
            <br />
            {getStatusByNumber(parseInt(item.virtual_id), currencies)}
          </td>
          <td style="text-align: left;">
            <pre>

            <Address receiver={item.receiver} />
            {item.receiver.substring(0, 10) +
                "..." +
                item.receiver.substring(
                  item.receiver.length - 10,
                  item.receiver.length
                )}
            </pre>
          </td>
          <td style="text-align: left;">
            {#each item.transfers as txn}
              {#if txn}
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
              {/if}
            {/each}
          </td>
          <td>{getStatusByNumber(item.status, status)}</td>
          <td>{new Date(item.created_at).toString()}</td>
          <td class="actions">
            {#if item.status === status.failed}
              <button
                on:click={() => {
                  approve(item.id);
                }}>Reinit</button
              >
            {:else if item.status === status.pending}
              <button
                on:click={() => {
                  approve(item.id);
                }}>Approve</button
              >
              <hr />
              <button
                on:click={() => {
                  success(item.id);
                }}>Success</button
              >
              <hr />
              <button
                on:click={() => {
                  rejected(item.id);
                }}>Reject</button
              >
            {/if}
          </td>
        </tr>
      {:else}
        <span>No data found.</span>
      {/each}
    </table>
  {/if}
</div>

<style>
  .Container {
    display: flex;
    align-items: center;
    justify-content: center;

    flex-direction: column;

    gap: 20px;
  }

  .actions button {
    width: 100%;
  }
</style>
