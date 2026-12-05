# Nira Chain modification (2026-12-05): new file, not part of upstream Blockscout v10.2.6.
defmodule BlockScoutWeb.API.V2.Proxy.NiraController do
  @moduledoc """
  Serves the Nira node's consensus REST API (`/nira/v1` of a nira-node, see `explorer/http.go`)
  under `/api/v2/nira`, so the browser only talks to the Blockscout API and the node stays private.
  Read-only and restricted to the node's own endpoints: not an open proxy.
  """
  use BlockScoutWeb, :controller

  @path ~r"\A(chain|consensus|committee|rewards|supply|validators(/[0-9A-Za-z]{1,66})?|checkpoints(/[0-9]{1,20})?)\z"
  @query ~w(from limit status)

  @doc "GET /api/v2/nira/*path"
  def proxy(conn, %{"path" => parts} = params) do
    path = Enum.join(parts, "/")
    base = Application.get_env(:block_scout_web, __MODULE__, [])[:rest_url]

    with true <- is_binary(base) and Regex.match?(@path, path),
         {:ok, %HTTPoison.Response{status_code: code, body: body}} <-
           HTTPoison.get(String.trim_trailing(base, "/") <> "/" <> path, [],
             params: Map.take(params, @query),
             recv_timeout: 10_000
           ) do
      conn
      |> put_resp_content_type("application/json")
      |> send_resp(code, body)
    else
      false -> conn |> put_status(404) |> json(%{message: "Not found"})
      {:error, _} -> conn |> put_status(502) |> json(%{message: "Nira node unreachable"})
    end
  end
end
